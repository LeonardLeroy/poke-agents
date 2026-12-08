/**
 * The live view of one agent: what it reads, writes, runs and looks up, rebuilt from raw transcript lines.
 * Pure, so the host and the browser harness share it. Every text is kept as plain text and shown as such.
 */
import { cleanText } from './transcript.ts';

export type LiveKind = 'read' | 'edit' | 'write' | 'shell' | 'search' | 'fetch' | 'find' | 'todo' | 'delegate' | 'say' | 'prompt' | 'tool';

/** One line of code, diff or output. `n` is its line number in the file, when known. */
export interface LiveLine {
  n?: number;
  text: string;
  mark?: '+' | '-' | '@';
}

export interface LiveLink {
  title: string;
  url: string;
}

export interface LiveItem {
  id: string;
  t: number;
  kind: LiveKind;
  /** Tool name, for tools. */
  tool?: string;
  state: 'running' | 'done' | 'error';
  /** When its result came. */
  endT?: number;
  /** The path, command, query or URL. */
  title: string;
  /** What it is for: a description, a prompt, a path searched. */
  note?: string;
  /** Code, diff or todo lines. */
  lines?: LiveLine[];
  /** Lines read, first and last. */
  range?: [number, number];
  links?: LiveLink[];
  todos?: { text: string; status: string }[];
  /** Output of a command, page text, report of a sub-agent. */
  output?: string;
  stderr?: string;
  /** Lines left out of `lines` or `output` to keep the view light. */
  hidden?: number;
  /** Runs in the background. */
  background?: boolean;
}

/** A change to the live view: a new item, or the result of a tool item. */
export type LiveUpdate =
  | { op: 'add'; item: LiveItem }
  | { op: 'end'; id: string; t: number; error: boolean; content: string; result?: Record<string, unknown> };

/** Items kept; the view only needs the recent ones. */
export const MAX_ITEMS = 150;
const MAX_LINES = 1500;
const MAX_LINE = 400;
const MAX_TEXT = 60_000;

const KINDS: Record<string, LiveKind> = {
  Read: 'read',
  NotebookRead: 'read',
  Edit: 'edit',
  MultiEdit: 'edit',
  NotebookEdit: 'edit',
  Write: 'write',
  Bash: 'shell',
  PowerShell: 'shell',
  WebSearch: 'search',
  WebFetch: 'fetch',
  Grep: 'find',
  Glob: 'find',
  TodoWrite: 'todo',
  Agent: 'delegate',
  Task: 'delegate',
};

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const clipText = (s: string, max = MAX_TEXT): string => (s.length > max ? `${s.slice(0, max)}\n…` : s);
const clipLine = (s: string): string => (s.length > MAX_LINE ? `${s.slice(0, MAX_LINE)}…` : s);

/** Splits text into lines, keeping the first ones; returns how many were left out. */
function linesOf(text: string, from = 1, mark?: LiveLine['mark']): { lines: LiveLine[]; hidden: number } {
  const all = text.replace(/\r\n?/g, '\n').split('\n');
  if (all.length > 1 && all.at(-1) === '') all.pop();
  const lines = all.slice(0, MAX_LINES).map((t, i) => ({ n: mark === '-' ? undefined : from + i, text: clipLine(t), ...(mark ? { mark } : {}) }));
  return { lines, hidden: Math.max(0, all.length - MAX_LINES) };
}

/** Text of a tool result, whatever its shape. */
function contentText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.map((b) => (b && typeof b === 'object' && (b as { type?: unknown }).type === 'text' ? str((b as { text?: unknown }).text) : '')).join('\n');
}

/** A tool call as the view shows it before its result. */
function itemOfTool(id: string, name: string, input: Record<string, unknown>, t: number): LiveItem {
  const kind = KINDS[name] ?? 'tool';
  const base = { id, t, kind, tool: name, state: 'running' as const };
  const path = str(input.file_path) || str(input.notebook_path) || str(input.path);
  switch (kind) {
    case 'read': {
      const offset = num(input.offset);
      const limit = num(input.limit);
      return { ...base, title: path, ...(offset !== undefined || limit !== undefined ? { range: [offset ?? 1, (offset ?? 1) + (limit ?? 2000) - 1] as [number, number] } : {}) };
    }
    case 'edit': {
      const edits = Array.isArray(input.edits) ? (input.edits as Record<string, unknown>[]) : [input];
      const lines: LiveLine[] = [];
      for (const e of edits) {
        if (lines.length) lines.push({ text: '', mark: '@' });
        lines.push(...linesOf(str(e.old_string), 1, '-').lines, ...linesOf(str(e.new_string || e.new_source), 1, '+').lines.map((l) => ({ text: l.text, mark: '+' as const })));
      }
      return { ...base, title: path, lines };
    }
    case 'write': {
      const { lines, hidden } = linesOf(str(input.content));
      return { ...base, title: path, lines, hidden };
    }
    case 'shell':
      return { ...base, title: str(input.command), note: str(input.description) || undefined, background: input.run_in_background === true || undefined };
    case 'search':
      return { ...base, title: str(input.query) };
    case 'fetch':
      return { ...base, title: str(input.url), note: str(input.prompt) || undefined };
    case 'find':
      return { ...base, title: str(input.pattern), note: [path, str(input.glob)].filter(Boolean).join(' · ') || undefined };
    case 'todo': {
      const todos = Array.isArray(input.todos) ? input.todos.map((x) => ({ text: str((x as Record<string, unknown>).content), status: str((x as Record<string, unknown>).status) || 'pending' })) : [];
      return { ...base, title: name, todos, state: 'done' };
    }
    case 'delegate':
      return { ...base, title: str(input.description) || name, note: str(input.subagent_type) || undefined, output: clipText(str(input.prompt), 4000), background: input.run_in_background === true || undefined };
    default: {
      const json = JSON.stringify(input, null, 2) ?? '';
      return { ...base, title: name, note: clipText(json, 2000) };
    }
  }
}

/** The updates one transcript line brings. Lines that do not parse bring none. */
export function liveUpdates(line: string): LiveUpdate[] {
  let o: Record<string, any>;
  try {
    o = JSON.parse(line);
  } catch {
    return [];
  }
  if (!o || typeof o !== 'object' || o.isMeta) return [];
  const t = typeof o.timestamp === 'string' ? Date.parse(o.timestamp) || 0 : 0;
  const content = o.message?.content;
  const out: LiveUpdate[] = [];
  if (o.type === 'assistant') {
    const blocks: unknown[] = Array.isArray(content) ? content : [];
    blocks.forEach((b, i) => {
      if (!b || typeof b !== 'object') return;
      const block = b as Record<string, unknown>;
      if (block.type === 'tool_use' && typeof block.id === 'string' && typeof block.name === 'string') {
        out.push({ op: 'add', item: itemOfTool(block.id, block.name, block.input && typeof block.input === 'object' ? (block.input as Record<string, unknown>) : {}, t) });
      } else if (block.type === 'text' && typeof block.text === 'string' && block.text.trim()) {
        out.push({ op: 'add', item: { id: `${o.uuid ?? o.message?.id ?? t}:${i}`, t, kind: 'say', state: 'done', title: '', output: clipText(block.text.trim(), 8000) } });
      }
    });
    return out;
  }
  if (o.type !== 'user') return [];
  if (Array.isArray(content)) {
    for (const b of content) {
      if (b?.type !== 'tool_result' || typeof b.tool_use_id !== 'string') continue;
      const result = o.toolUseResult && typeof o.toolUseResult === 'object' && !Array.isArray(o.toolUseResult) ? (o.toolUseResult as Record<string, unknown>) : undefined;
      out.push({ op: 'end', id: b.tool_use_id, t, error: b.is_error === true, content: clipText(contentText(b.content), 200_000), ...(result ? { result } : {}) });
    }
    if (out.length) return out;
  }
  // a prompt typed by the user, not a notice or a command the agent CLI injected
  const typed = typeof content === 'string' ? content : Array.isArray(content) ? content.map((b) => (b?.type === 'text' ? str(b.text) : '')).join('\n') : '';
  if (typed && o.origin?.kind !== 'task-notification' && !/^\s*(<task-notification>|<command-|<local-command|Caveat:|\[Request interrupted)/.test(typed)) {
    const text = cleanText(typed);
    if (text) out.push({ op: 'add', item: { id: String(o.uuid ?? `prompt:${t}`), t, kind: 'prompt', state: 'done', title: '', output: clipText(text, 4000) } });
  }
  return out;
}

/** `Read` results number their lines, as `  12\tcode` or `  12→code`. */
function readLines(text: string): { lines: LiveLine[]; hidden: number } {
  const all = text.replace(/\r\n?/g, '\n').split('\n');
  const lines: LiveLine[] = [];
  for (const raw of all) {
    const m = /^\s*(\d+)(?:\t|→)(.*)$/.exec(raw);
    if (m) lines.push({ n: Number(m[1]), text: clipLine(m[2]!) });
  }
  return lines.length ? { lines: lines.slice(0, MAX_LINES), hidden: Math.max(0, lines.length - MAX_LINES) } : linesOf(text);
}

/** Diff lines from a structured patch: hunks of ` `, `-` and `+` lines with their line numbers. */
function patchLines(patch: unknown): LiveLine[] | undefined {
  if (!Array.isArray(patch) || !patch.length) return undefined;
  const lines: LiveLine[] = [];
  for (const h of patch as Record<string, unknown>[]) {
    let oldN = num(h.oldStart) ?? 1;
    let newN = num(h.newStart) ?? 1;
    lines.push({ text: `@@ -${oldN},${num(h.oldLines) ?? 0} +${newN},${num(h.newLines) ?? 0} @@`, mark: '@' });
    for (const raw of Array.isArray(h.lines) ? (h.lines as unknown[]) : []) {
      const s = str(raw);
      const sign = s[0];
      const text = clipLine(s.slice(1));
      if (sign === '-') lines.push({ n: oldN++, text, mark: '-' });
      else if (sign === '+') lines.push({ n: newN++, text, mark: '+' });
      else {
        lines.push({ n: newN++, text });
        oldN++;
      }
      if (lines.length >= MAX_LINES) return lines;
    }
  }
  return lines;
}

/** Search results are given as `Links: [{"title": …, "url": …}, …]`. */
function linksOf(text: string): LiveLink[] {
  const links: LiveLink[] = [];
  for (const m of text.matchAll(/\{"title":"((?:[^"\\]|\\.)*)","url":"((?:[^"\\]|\\.)*)"\}/g)) {
    try {
      links.push({ title: JSON.parse(`"${m[1]}"`), url: JSON.parse(`"${m[2]}"`) });
    } catch {
      // a broken entry is skipped
    }
    if (links.length >= 20) break;
  }
  return links;
}

/** What a result adds to its item. */
function finish(item: LiveItem, u: Extract<LiveUpdate, { op: 'end' }>): LiveItem {
  const r = u.result ?? {};
  const done: LiveItem = { ...item, state: u.error ? 'error' : 'done', endT: u.t };
  // a failed command keeps its output, it tells what went wrong
  if (u.error && item.kind !== 'shell') return { ...done, output: clipText(u.content, 8000) };
  switch (item.kind) {
    case 'read':
      return { ...done, ...readLines(u.content) };
    case 'edit':
    case 'write': {
      const lines = patchLines(r.structuredPatch);
      // a new file has no patch: its content stays as written
      return lines && (item.kind === 'edit' || r.type === 'update') ? { ...done, lines, hidden: 0 } : done;
    }
    case 'shell': {
      const task = str(r.backgroundTaskId);
      const stdout = typeof r.stdout === 'string' && (r.stdout || !u.content) ? r.stdout : u.content;
      const out = linesOf(stdout);
      return {
        ...done,
        output: task ? '' : out.lines.map((l) => l.text).join('\n'),
        stderr: str(r.stderr) ? clipText(str(r.stderr), 20_000) : undefined,
        hidden: task ? 0 : out.hidden,
        ...(task ? { background: true, note: item.note } : {}),
      };
    }
    case 'search': {
      const links = linksOf(u.content);
      const summary = u.content.replace(/^Web search results for query:[^\n]*\n*/, '').replace(/Links: \[[\s\S]*?\]\n*/, '').trim();
      return { ...done, links, output: summary ? clipText(summary, 6000) : undefined };
    }
    case 'fetch':
      return { ...done, output: clipText(typeof r.result === 'string' ? r.result : u.content) };
    case 'find': {
      const { lines, hidden } = linesOf(u.content);
      return { ...done, lines, hidden };
    }
    case 'delegate':
      return { ...done, output: clipText(u.content, 20_000) };
    case 'todo':
      return done;
    default:
      return { ...done, output: clipText(u.content, 20_000) };
  }
}

/** The items after an update; the newest last, the oldest dropped past `MAX_ITEMS`. */
export function applyLive(items: LiveItem[], u: LiveUpdate): LiveItem[] {
  if (u.op === 'add') {
    if (items.some((i) => i.id === u.item.id)) return items;
    const next = [...items, u.item];
    return next.length > MAX_ITEMS ? next.slice(-MAX_ITEMS) : next;
  }
  const at = items.findIndex((i) => i.id === u.id);
  if (at < 0) return items;
  const next = items.slice();
  next[at] = finish(items[at]!, u);
  return next;
}
