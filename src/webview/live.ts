/**
 * The live view: follows one agent and shows what it reads, writes, runs and looks up as it happens.
 * Everything coming from transcripts is set as text, never as HTML.
 */
import './live.css';
import { ACTIVITY_LABEL } from '../core/activity.ts';
import { tr } from '../core/i18n.ts';
import { type LiveItem, type LiveKind, type LiveLine, MAX_ITEMS } from '../core/live.ts';
import type { LiveAgent, LiveHostMessage, LiveViewMessage } from '../shared/protocol.ts';
import { drawFrame, SpriteBank } from './sprites.ts';

type Api = { postMessage(message: LiveViewMessage): void };
declare const acquireVsCodeApi: (() => Api) | undefined;
declare global {
  interface Window {
    mockLive?: Api;
  }
}

const api: Api = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : (window.mockLive ?? { postMessage() {} });
const post = (m: LiveViewMessage) => api.postMessage(m);

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

const ICON: Record<LiveKind, string> = {
  read: '◧',
  edit: '✎',
  write: '✚',
  shell: '❯',
  search: '⌕',
  fetch: '◍',
  find: '⌖',
  todo: '☑',
  delegate: '✦',
  say: '❝',
  prompt: '›',
  tool: '⚙',
};

const KIND_LABEL: Record<LiveKind, string> = {
  read: 'Reads',
  edit: 'Edits',
  write: 'Writes',
  shell: 'Runs',
  search: 'Searches the web',
  fetch: 'Reads a page',
  find: 'Searches the code',
  todo: 'Plans',
  delegate: 'Delegates',
  say: 'Says',
  prompt: 'You asked',
  tool: 'Uses a tool',
};

// ------------------------------------------------------------ state

let agent: LiveAgent | undefined;
let items: LiveItem[] = [];
/** The item on stage when not following the newest one. */
let pinned: string | undefined;
/** What the stage shows, to redraw only when it changes. */
let shownKey = '';
const bank = new SpriteBank((key) => post({ type: 'sprite', key }));

const app = document.getElementById('app')!;
const bar = el('header', 'bar');
const portrait = el('canvas', 'portrait');
portrait.width = 36;
portrait.height = 36;
const who = el('div', 'who');
const liveButton = el('button', 'live');
const timeline = el('nav', 'timeline');
timeline.setAttribute('aria-label', tr('Steps'));
const stage = el('section', 'stage');
stage.setAttribute('aria-live', 'polite');
const body = el('div', 'body');
body.append(timeline, stage);
bar.append(portrait, who, liveButton);
app.append(bar, body);

liveButton.addEventListener('click', () => {
  pinned = undefined;
  render();
});

// ------------------------------------------------------------ helpers

const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;
const dirName = (p: string) => p.slice(0, Math.max(0, p.length - baseName(p).length));
const hostOf = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
};

function duration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

function clock(t: number): string {
  return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** Short text of an item for the timeline. */
function headline(item: LiveItem): string {
  if (item.kind === 'say' || item.kind === 'prompt') return (item.output ?? '').replace(/\*\*|`|^#+\s*/gm, '').replace(/\s+/g, ' ').slice(0, 90);
  if (item.kind === 'read' || item.kind === 'edit' || item.kind === 'write') return baseName(item.title);
  if (item.kind === 'shell') return item.note || item.title.split('\n')[0]!;
  if (item.kind === 'todo') return tr('{done}/{total} done', { done: item.todos?.filter((t) => t.status === 'completed').length ?? 0, total: item.todos?.length ?? 0 });
  return item.title;
}

/** A clickable path that opens the file in the editor. */
function pathLink(path: string, line?: number): HTMLElement {
  const link = el('button', 'path');
  link.title = tr('Open in the editor');
  link.append(el('span', 'dir', dirName(path)), el('span', 'base', baseName(path)));
  link.addEventListener('click', () => post({ type: 'open', path, ...(line ? { line } : {}) }));
  return link;
}

/** Starts a timer showing how long the item has been running. */
function since(item: LiveItem): HTMLElement {
  const span = el('span', 'elapsed', item.endT ? duration(item.endT - item.t) : '');
  if (!item.endT) span.dataset.since = String(item.t);
  return span;
}

// ------------------------------------------------------------ syntax colors

const KEYWORDS = new Set(
  (
    'abstract as async await break case catch class const continue def default defer del do done echo elif else enum esac except export extends ' +
    'fi final finally fn for from func function go if impl implements import in interface is lambda let local loop match mod module mut new ' +
    'not of or and package pass private protected pub public raise readonly return select self static struct super switch then this throw try ' +
    'type typeof use var void when where while with yield keyof satisfies declare namespace'
  ).split(' '),
);
const LITERALS = new Set('true false null undefined None True False nil NaN Infinity'.split(' '));
const HASH_COMMENTS = /\.(py|sh|bash|zsh|ps1|psm1|ya?ml|toml|rb|r|pl|conf|ini|env|mk|cmake|dockerfile|gitignore)$|(^|[\\/])(makefile|dockerfile|\.gitignore)$/i;
const NO_COLORS = /\.(md|markdown|txt|log|csv|lock)$/i;
const TOKEN = /(\/\/.*$|#.*$)|(\/\*)|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?)|(\b\d[\w.]*\b)|([A-Za-z_$][\w$]*)/g;

/** Colors one line of code into `into`; returns whether a block comment is still open at its end. */
function colorLine(into: HTMLElement, text: string, path: string, inBlock: boolean): boolean {
  if (NO_COLORS.test(path)) {
    into.textContent = text;
    return false;
  }
  const hash = HASH_COMMENTS.test(path);
  let at = 0;
  const push = (s: string, cls?: string) => {
    if (!s) return;
    if (cls) into.append(el('span', cls, s));
    else into.append(s);
  };
  if (inBlock) {
    const end = text.indexOf('*/');
    if (end < 0) {
      push(text, 'tk-comment');
      return true;
    }
    push(text.slice(0, end + 2), 'tk-comment');
    at = end + 2;
  }
  TOKEN.lastIndex = at;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(text))) {
    push(text.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[1]) {
      const isHash = m[1].startsWith('#');
      if (isHash !== hash) {
        // `#` in a C-like file, or `//` in a shell script: not a comment, color the rest normally
        push(m[1][0]!);
        at = m.index + 1;
        TOKEN.lastIndex = at;
        continue;
      }
      push(m[1], 'tk-comment');
    } else if (m[2]) {
      if (hash) {
        push(m[2]);
        continue;
      }
      const end = text.indexOf('*/', at);
      if (end < 0) {
        push(text.slice(m.index), 'tk-comment');
        return true;
      }
      push(text.slice(m.index, end + 2), 'tk-comment');
      at = end + 2;
      TOKEN.lastIndex = at;
    } else if (m[3]) push(m[3], 'tk-string');
    else if (m[4]) push(m[4], 'tk-number');
    else if (m[5]) {
      const word = m[5];
      const next = text.slice(at).match(/^\s*\(/);
      push(word, KEYWORDS.has(word) ? 'tk-keyword' : LITERALS.has(word) ? 'tk-literal' : next ? 'tk-call' : /^[A-Z][a-z]/.test(word) ? 'tk-type' : undefined);
    }
  }
  push(text.slice(at));
  return false;
}

/** Code or diff lines with their numbers; the first changed line is scrolled to. */
function codeView(lines: LiveLine[], path: string, opts: { reveal?: boolean; hidden?: number } = {}): HTMLElement {
  const box = el('div', 'code');
  let block = false;
  let first: HTMLElement | undefined;
  lines.forEach((line, i) => {
    const row = el('div', `row${line.mark === '+' ? ' add' : line.mark === '-' ? ' del' : line.mark === '@' ? ' hunk' : ''}`);
    if ((line.mark === '+' || line.mark === '-') && !first) first = row;
    if (opts.reveal && i < 80) row.style.animationDelay = `${i * 14}ms`;
    const text = el('span', 'tx');
    if (line.mark === '@') text.textContent = line.text;
    else block = colorLine(text, line.text, path, block);
    row.append(el('span', 'ln', line.n === undefined ? '' : String(line.n)), el('span', 'sign', line.mark === '+' ? '+' : line.mark === '-' ? '−' : ''), text);
    if (line.n !== undefined && line.mark !== '-') {
      row.addEventListener('dblclick', () => post({ type: 'open', path, line: line.n }));
    }
    box.append(row);
  });
  if (opts.reveal) box.classList.add('reveal');
  if (opts.hidden) box.append(el('div', 'more', tr('{n} more lines', { n: opts.hidden })));
  if (first) requestAnimationFrame(() => first!.scrollIntoView({ block: 'center' }));
  return box;
}

// ------------------------------------------------------------ text with a little markdown

/** Bold, inline code and links as elements, everything else as text. */
function inline(into: HTMLElement, text: string): void {
  const re = /(\*\*[^*]+\*\*)|(`[^`]+`)|\[([^\]]+)\]\((https?:[^)\s]+)\)/g;
  let at = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    into.append(text.slice(at, m.index));
    if (m[1]) into.append(el('strong', undefined, m[1].slice(2, -2)));
    else if (m[2]) into.append(el('code', undefined, m[2].slice(1, -1)));
    else {
      const a = el('a', undefined, m[3]);
      a.href = '#';
      const url = m[4]!;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        post({ type: 'url', url });
      });
      into.append(a);
    }
    at = m.index + m[0].length;
  }
  into.append(text.slice(at));
}

function prose(text: string): HTMLElement {
  const box = el('div', 'prose');
  let list: HTMLElement | undefined;
  let fence: HTMLElement | undefined;
  for (const raw of text.split('\n')) {
    if (/^\s*```/.test(raw)) {
      if (fence) fence = undefined;
      else box.append((fence = el('pre', 'fence')));
      list = undefined;
      continue;
    }
    if (fence) {
      fence.append(`${raw}\n`);
      continue;
    }
    const line = raw.trimEnd();
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    const bullet = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (heading) {
      list = undefined;
      const h = el('div', `h h${heading[1]!.length}`);
      inline(h, heading[2]!);
      box.append(h);
    } else if (bullet) {
      if (!list) box.append((list = el('ul')));
      const li = el('li');
      inline(li, bullet[1]!);
      list.append(li);
    } else if (line) {
      list = undefined;
      const p = el('p');
      inline(p, line);
      box.append(p);
    } else list = undefined;
  }
  return box;
}

// ------------------------------------------------------------ terminal colors

const ANSI = /\x1b\[([\d;]*)m/g;
const SGR: Record<number, string> = { 30: 'black', 31: 'red', 32: 'green', 33: 'yellow', 34: 'blue', 35: 'magenta', 36: 'cyan', 37: 'white' };

/** Output text with its ANSI colors kept as classes. */
function terminalText(into: HTMLElement, text: string, cls?: string): void {
  let color: string | undefined;
  let bold = false;
  let at = 0;
  const push = (s: string) => {
    if (!s) return;
    const span = el('span', [cls, color && `ansi-${color}`, bold && 'ansi-bold'].filter(Boolean).join(' ') || undefined, s);
    into.append(span);
  };
  let m: RegExpExecArray | null;
  ANSI.lastIndex = 0;
  while ((m = ANSI.exec(text))) {
    push(text.slice(at, m.index));
    at = m.index + m[0].length;
    for (const code of (m[1] || '0').split(';').map(Number)) {
      if (code === 0) [color, bold] = [undefined, false];
      else if (code === 1) bold = true;
      else if (code === 22) bold = false;
      else if (code === 39) color = undefined;
      else if (SGR[code]) color = SGR[code];
      else if (SGR[code - 60]) color = `bright-${SGR[code - 60]}`;
    }
  }
  push(text.slice(at));
}

// ------------------------------------------------------------ the stage

function card(item: LiveItem): HTMLElement {
  const box = el('article', `card kind-${item.kind} state-${item.state}`);
  const head = el('div', 'card-head');
  head.append(el('span', 'icon', ICON[item.kind]), el('span', 'verb', tr(KIND_LABEL[item.kind])));
  if (item.tool && item.kind === 'tool') head.append(el('span', 'chip', item.tool.replace(/^mcp__/, '').replace(/__/g, ' · ')));
  const meta = el('span', 'meta');
  if (item.state === 'running') meta.append(el('span', 'spinner'), since(item));
  else if (item.endT) meta.append(since(item));
  if (item.state === 'error') meta.append(el('span', 'badge error', tr('error')));
  meta.append(el('span', 'time', clock(item.t)));
  head.append(meta);
  box.append(head);

  switch (item.kind) {
    case 'read':
    case 'edit':
    case 'write': {
      const sub = el('div', 'sub');
      sub.append(pathLink(item.title, item.range?.[0] ?? item.lines?.find((l) => l.mark === '+')?.n));
      if (item.kind === 'read' && item.range) sub.append(el('span', 'dim', tr('lines {from}–{to}', { from: item.range[0], to: item.range[1] })));
      if (item.kind === 'edit' && item.state === 'running') sub.append(el('span', 'dim', tr('waiting to apply')));
      if (item.kind === 'edit' && item.lines) {
        const add = item.lines.filter((l) => l.mark === '+').length;
        const del = item.lines.filter((l) => l.mark === '-').length;
        sub.append(el('span', 'stat add', `+${add}`), el('span', 'stat del', `−${del}`));
      }
      box.append(sub);
      if (item.state === 'error') box.append(errorBox(item.output));
      else if (item.lines?.length) {
        box.append(codeView(item.lines, item.title, { reveal: item.kind === 'write', hidden: item.hidden }));
      } else if (item.state === 'running') box.append(el('div', 'loading', tr('Opening…')));
      break;
    }
    case 'shell': {
      const term = el('div', 'term');
      if (item.note) term.append(el('div', 'comment', `# ${item.note}`));
      item.title.split('\n').forEach((line, i) => {
        const row = el('div', 'cmd');
        row.append(el('span', 'prompt', i === 0 ? '❯' : ' '), el('span', undefined, line));
        term.append(row);
      });
      const out = el('pre', 'out');
      if (item.output) terminalText(out, item.output);
      if (item.stderr) terminalText(out, (item.output ? '\n' : '') + item.stderr, 'stderr');
      if (item.state === 'error' && !item.output && !item.stderr) terminalText(out, '', 'stderr');
      if (out.childNodes.length) term.append(out);
      if (item.hidden) term.append(el('div', 'more', tr('{n} more lines', { n: item.hidden })));
      if (item.state === 'running') term.append(el('div', 'cursor-line', item.background ? tr('Running in the background…') : ''));
      else if (item.background) term.append(el('div', 'note', tr('Sent to the background: watch it in the basement.')));
      box.append(term);
      requestAnimationFrame(() => (term.scrollTop = term.scrollHeight));
      break;
    }
    case 'search': {
      const field = el('div', 'searchbox');
      field.append(el('span', 'glass', '⌕'), el('span', 'query', item.title));
      box.append(field);
      if (item.state === 'running') box.append(el('div', 'loading', tr('Searching…')));
      if (item.links?.length) {
        const list = el('ol', 'results');
        item.links.forEach((link, i) => {
          const li = el('li');
          li.style.animationDelay = `${i * 40}ms`;
          const a = el('button', 'result');
          a.append(el('span', 'host', hostOf(link.url)), el('span', 'title', link.title || link.url), el('span', 'url', link.url));
          a.addEventListener('click', () => post({ type: 'url', url: link.url }));
          li.append(a);
          list.append(li);
        });
        box.append(list);
      }
      if (item.output) box.append(prose(item.output));
      break;
    }
    case 'fetch': {
      const frame = el('div', 'browser');
      const url = el('button', 'urlbar');
      url.title = tr('Open in the browser');
      url.append(el('span', 'lock', /^https:/.test(item.title) ? '🔒' : '◌'), el('span', 'host', hostOf(item.title)), el('span', 'rest', item.title.replace(/^https?:\/\/[^/]+/, '')));
      url.addEventListener('click', () => post({ type: 'url', url: item.title }));
      frame.append(url);
      if (item.state === 'running') frame.append(el('div', 'progress'));
      if (item.note) frame.append(el('div', 'ask', item.note));
      if (item.output) frame.append(prose(item.output));
      box.append(frame);
      break;
    }
    case 'find': {
      const sub = el('div', 'sub');
      sub.append(el('code', 'pattern', item.title));
      if (item.note) sub.append(el('span', 'dim', item.note));
      box.append(sub);
      if (item.lines?.length) {
        const list = el('div', 'matches');
        for (const line of item.lines) {
          const m = /^(.+?):(\d+)[:-](.*)$/.exec(line.text);
          const row = el('div', 'match');
          if (m) {
            row.append(pathLink(m[1]!, Number(m[2])), el('span', 'ln', m[2]), el('span', 'tx', m[3]!.trim()));
          } else if (/[\\/.]/.test(line.text) && !/\s{2}/.test(line.text)) row.append(pathLink(line.text.trim()));
          else row.append(el('span', 'tx', line.text));
          list.append(row);
        }
        if (item.hidden) list.append(el('div', 'more', tr('{n} more lines', { n: item.hidden })));
        box.append(list);
      } else if (item.state === 'done') box.append(el('div', 'loading', tr('No match')));
      else box.append(el('div', 'loading', tr('Searching…')));
      break;
    }
    case 'todo': {
      const list = el('ul', 'todos');
      for (const todo of item.todos ?? []) list.append(el('li', `todo ${todo.status}`, `${todo.status === 'completed' ? '✓' : todo.status === 'in_progress' ? '▸' : '○'} ${todo.text}`));
      box.append(list);
      break;
    }
    case 'delegate': {
      const sub = el('div', 'sub');
      sub.append(el('strong', undefined, item.title));
      if (item.note) sub.append(el('span', 'chip', item.note));
      box.append(sub);
      if (item.output) {
        const brief = el('details', 'brief');
        brief.open = item.state === 'running';
        brief.append(el('summary', undefined, item.state === 'running' ? tr('Brief') : tr('Report')), prose(item.output));
        box.append(brief);
      }
      break;
    }
    case 'say':
      box.append(prose(item.output ?? ''));
      break;
    case 'prompt':
      box.append(el('div', 'bubble', item.output ?? ''));
      break;
    default: {
      if (item.note) box.append(el('pre', 'json', item.note));
      if (item.output) {
        const out = el('pre', 'out');
        terminalText(out, item.output);
        box.append(out);
      }
    }
  }
  if (item.state === 'error' && item.kind !== 'read' && item.kind !== 'edit' && item.kind !== 'write' && item.kind !== 'shell' && item.output) box.append(errorBox(item.output));
  return box;
}

function errorBox(text?: string): HTMLElement {
  const box = el('pre', 'errorbox');
  terminalText(box, text || tr('error'));
  return box;
}

function emptyStage(): HTMLElement {
  const box = el('div', 'empty');
  box.append(el('div', 'empty-dot'), el('p', undefined, tr('Waiting for {name} to do something…', { name: agent?.name ?? '…' })));
  return box;
}

// ------------------------------------------------------------ render

function current(): LiveItem | undefined {
  if (pinned) return items.find((i) => i.id === pinned);
  // the newest step, but a message right after a tool does not hide a tool still running
  for (let i = items.length - 1; i >= 0; i--) if (items[i]!.state === 'running' && items[i]!.kind !== 'say') return items[i];
  return items.at(-1);
}

function renderBar(): void {
  who.replaceChildren();
  const name = el('div', 'name');
  name.append(el('span', undefined, agent?.name ?? '…'));
  if (agent?.level !== undefined) name.append(el('span', 'level', tr('Lv{level}', { level: agent.level })));
  const status = el('div', 'status');
  if (agent) {
    const label = agent.gone ? tr('Left the lab') : agent.maybeWaiting ? tr('Waiting for approval?') : tr(ACTIVITY_LABEL[agent.activity]);
    status.append(el('span', `dot ${agent.gone ? 'off' : agent.activity === 'waiting' || agent.maybeWaiting ? 'wait' : agent.activity === 'sleeping' || agent.activity === 'idle' ? 'idle' : 'on'}`), el('span', undefined, label));
    if (agent.detail && !agent.gone) status.append(el('span', 'dim', ` · ${agent.tool}: ${agent.detail}`));
  }
  who.append(name, status);
  liveButton.replaceChildren(el('span', 'rec'), el('span', undefined, pinned ? tr('Back to live') : tr('Live')));
  liveButton.classList.toggle('paused', !!pinned);
  liveButton.title = pinned ? tr('Follow the newest step again') : tr('Following the newest step');
}

function renderTimeline(shown?: LiveItem): void {
  const list = el('ol');
  for (const item of items) {
    const li = el('li', `step kind-${item.kind} state-${item.state}${item === shown ? ' on' : ''}`);
    const b = el('button');
    b.append(el('span', 'icon', ICON[item.kind]), el('span', 'label', headline(item)), el('span', 'when', item.state === 'running' ? '' : clock(item.t).slice(0, 5)));
    if (item.state === 'running') b.append(el('span', 'spinner'));
    b.addEventListener('click', () => {
      pinned = item === items.at(-1) ? undefined : item.id;
      render();
    });
    li.append(b);
    list.append(li);
  }
  const keep = timeline.scrollTop;
  const atEnd = timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight < 40;
  timeline.replaceChildren(list);
  if (!pinned && atEnd) timeline.scrollTop = timeline.scrollHeight;
  else timeline.scrollTop = keep;
}

function render(): void {
  const shown = current();
  renderBar();
  renderTimeline(shown);
  const key = shown ? `${shown.id}:${shown.state}:${shown.endT ?? ''}:${shown.lines?.length ?? 0}` : 'empty';
  if (key === shownKey) return;
  const sameItem = shown && shownKey.startsWith(`${shown.id}:`);
  shownKey = key;
  const view = shown ? card(shown) : emptyStage();
  if (!sameItem) view.classList.add('enter');
  stage.replaceChildren(view);
}

// ------------------------------------------------------------ ticking

setInterval(() => {
  const now = Date.now();
  for (const span of document.querySelectorAll<HTMLElement>('[data-since]')) span.textContent = duration(now - Number(span.dataset.since));
}, 250);

let drawn = 0;
const animate = (t: number) => {
  requestAnimationFrame(animate);
  if (t - drawn < 60 || !agent?.key) return;
  drawn = t;
  const g = portrait.getContext('2d')!;
  g.clearRect(0, 0, portrait.width, portrait.height);
  drawFrame(g, bank.get(agent.key), agent.activity === 'sleeping' ? ['Sleep', 'Idle'] : ['Idle', 'Walk'], t, 0, 6);
};
requestAnimationFrame(animate);

// ------------------------------------------------------------ messages

window.addEventListener('message', (e: MessageEvent<LiveHostMessage>) => {
  const m = e.data;
  if (!m || typeof m !== 'object') return;
  if (m.type === 'agent') {
    agent = m.agent;
    renderBar();
    // the empty stage names the agent: drawn before it arrived, it named the one watched before
    if (!items.length) render();
  } else if (m.type === 'items') {
    if (m.reset) {
      items = m.items;
      pinned = undefined;
      shownKey = '';
    } else {
      for (const item of m.items) {
        const at = items.findIndex((i) => i.id === item.id);
        if (at >= 0) items[at] = item;
        else items.push(item);
      }
      if (items.length > MAX_ITEMS) items = items.slice(-MAX_ITEMS);
      if (pinned && !items.some((i) => i.id === pinned)) pinned = undefined;
    }
    render();
  } else if (m.type === 'sprite') bank.receive(m);
});

document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const at = items.findIndex((i) => i === current());
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    const next = items[Math.max(0, Math.min(items.length - 1, at + (e.key === 'ArrowUp' ? -1 : 1)))];
    if (next) pinned = next === items.at(-1) ? undefined : next.id;
    e.preventDefault();
    render();
  } else if (e.key === 'End' || e.key === 'Escape') {
    pinned = undefined;
    render();
  }
});

render();
post({ type: 'ready' });
