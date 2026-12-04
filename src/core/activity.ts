import type { Activity } from '../shared/protocol.ts';

/** English names of the activities; the webview translates them. */
export const ACTIVITY_LABEL: Record<Activity, string> = {
  idle: 'Idle',
  sleeping: 'Sleeping',
  thinking: 'Thinking',
  reading: 'Reading',
  writing: 'Writing',
  running: 'Running',
  searching: 'Searching',
  browsing: 'Browsing',
  planning: 'Planning',
  delegating: 'Delegating',
  waiting: 'Waiting for you',
  tooling: 'Using a tool',
  done: 'Done',
};

const TOOLS: Record<string, Activity> = {
  Read: 'reading',
  NotebookRead: 'reading',
  LS: 'reading',
  Edit: 'writing',
  MultiEdit: 'writing',
  Write: 'writing',
  NotebookEdit: 'writing',
  Bash: 'running',
  PowerShell: 'running',
  BashOutput: 'running',
  KillShell: 'running',
  KillBash: 'running',
  Monitor: 'running',
  Grep: 'searching',
  Glob: 'searching',
  ToolSearch: 'searching',
  LSP: 'searching',
  WebFetch: 'browsing',
  WebSearch: 'browsing',
  TodoWrite: 'planning',
  EnterPlanMode: 'planning',
  ExitPlanMode: 'planning',
  Agent: 'delegating',
  Task: 'delegating',
  AskUserQuestion: 'waiting',
};

/** Tools that usually stop for a permission prompt when not pre-approved. */
const PERMISSION_PRONE = new Set(['Bash', 'PowerShell', 'Edit', 'MultiEdit', 'Write', 'NotebookEdit', 'WebFetch']);

export const isSpawnTool = (tool: string): boolean => tool === 'Agent' || tool === 'Task';

export function activityOf(tool: string): Activity {
  const known = TOOLS[tool];
  if (known) return known;
  const t = tool.toLowerCase();
  if (/browser|navigate|fetch|web/.test(t)) return 'browsing';
  if (/plan|todo/.test(t)) return 'planning';
  if (/search|find|grep|query|list/.test(t)) return 'searching';
  if (/read|get|view|open/.test(t)) return 'reading';
  if (/write|edit|create|update|save|delete/.test(t)) return 'writing';
  if (/run|exec|shell|terminal|command/.test(t)) return 'running';
  return 'tooling';
}

export const mayAskPermission = (tool: string): boolean => PERMISSION_PRONE.has(tool) || tool.startsWith('mcp__');

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
export const basename = (p: string): string => p.split(/[\\/]/).filter(Boolean).pop() ?? p;

/** Short human-readable target of a tool call: file name, command, pattern, host... */
export function detailOf(tool: string, input: Record<string, unknown>): string {
  const str = (k: string) => (typeof input[k] === 'string' ? (input[k] as string).trim() : '');
  const file = str('file_path') || str('notebook_path');
  if (file) return basename(file);
  if (isSpawnTool(tool)) return clip(str('description') || str('subagent_type'), 60);
  const url = str('url');
  if (url) {
    try {
      const u = new URL(url);
      return clip(u.hostname + (u.pathname === '/' ? '' : u.pathname), 60);
    } catch {
      return clip(url, 60);
    }
  }
  const list = todoList(input);
  if (list) return `${list.length} tasks`;
  const text = str('description') || str('command') || str('pattern') || str('query') || str('skill') || str('path') || str('prompt');
  return clip(text.split('\n')[0] ?? '', 60);
}

/** What a Pokémon holds up while it works: a map to search, a scroll for docs, a gear for config files, a potion for tests. */
export type Item = 'map' | 'scroll' | 'gear' | 'potion';

const DOCS = /\.(md|mdx|markdown|rst|adoc|txt)$/;
const CONFIG = /\.(json|jsonc|ya?ml|toml|ini|cfg|conf|env|lock)$|^\.env|^\.[\w.-]+rc$|\.config\.[cm]?[jt]s$|^(dockerfile|makefile)$/;
const TESTS = /(^|[\s./_:-])(tests?|specs?|__tests__)([\s./_:-]|$)|\b(jest|vitest|pytest|mocha|playwright)\b/;

/** The item for a tool call, from the tool and its detail (a file name, a command...). */
export function itemOf(tool: string, detail: string): Item | undefined {
  if (activityOf(tool) === 'searching' || /search/i.test(tool)) return 'map';
  const d = detail.toLowerCase();
  if (DOCS.test(d)) return 'scroll';
  if (CONFIG.test(d)) return 'gear';
  if (TESTS.test(d)) return 'potion';
  return undefined;
}

/** A command that runs tests, from the tool and its detail: `npm test`, `pytest -q`, "Run the test suite"... */
export const isTestRun = (tool: string, detail: string): boolean => activityOf(tool) === 'running' && TESTS.test(detail.toLowerCase());

/** Planning tools carry their list as `todos` or `items` of `{ content, status }`. */
export function todoList(input: Record<string, unknown>): unknown[] | undefined {
  const list = Array.isArray(input.todos) ? input.todos : Array.isArray(input.items) ? input.items : undefined;
  return list?.every((i) => i && typeof i === 'object' && 'content' in i) ? list : undefined;
}
