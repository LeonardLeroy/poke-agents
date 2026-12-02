/** Types shared by the extension host and the webview. */
import type { SpriteInfo } from '../core/animdata.ts';

export type Activity =
  | 'idle'
  | 'sleeping'
  | 'thinking'
  | 'reading'
  | 'writing'
  | 'running'
  | 'searching'
  | 'browsing'
  | 'planning'
  | 'delegating'
  | 'waiting'
  | 'tooling'
  | 'done';

export interface Todo {
  text: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface FileTouch {
  path: string;
  write: boolean;
  t: number;
}

export interface Action {
  tool: string;
  detail: string;
  activity: Activity;
  t: number;
  ms?: number;
  error?: boolean;
}

export interface AgentView {
  /** Session id for orchestrators, `<session>/<spawning tool id>` for sub-agents. */
  id: string;
  sessionId: string;
  parentId?: string;
  depth: number;
  kind: 'orchestrator' | 'subagent';
  agentType?: string;
  title: string;
  task?: string;
  activity: Activity;
  tool?: string;
  detail?: string;
  /** A permission-prone tool has been pending long enough to suspect a prompt. */
  maybeWaiting: boolean;
  lastErrorAt?: number;
  turnEndedAt?: number;
  todos: Todo[];
  files: FileTouch[];
  history: Action[];
  tokens: { output: number; context: number };
  model?: string;
  cwd?: string;
  branch?: string;
  startedAt: number;
  lastEventAt: number;
  toolCount: number;
  errorCount: number;
  doneAt?: number;
}

export type SpawnEffect = 'split' | 'ball' | 'none';

export interface ViewConfig {
  spawnEffect: SpawnEffect;
}

/** Sprite folder `key` is `0025` or `0025/0000/0001` (shiny); `base` is its URL in the webview. */
export type SpriteMessage = { type: 'sprite'; key: string; base?: string; info?: SpriteInfo; error?: string };

export type HostMessage = { type: 'agents'; agents: AgentView[]; now: number } | { type: 'config'; config: ViewConfig } | SpriteMessage;

export type ViewMessage = { type: 'ready' } | { type: 'open'; path: string } | { type: 'sprite'; key: string };
