import type { Action, Activity, AgentView, FileTouch, Todo } from '../shared/protocol.ts';
import { activityOf, detailOf, isSpawnTool, permissionWaitMs, todoList } from './activity.ts';
import { type HookEvent, isPermissionPrompt } from './hooks.ts';
import { levelOf, xpOf } from './progress.ts';
import { cleanText, type TranscriptEvent } from './transcript.ts';

export { SLOW_WAIT_MS, WAIT_MS } from './activity.ts';
/** Idle for this long after a turn: the Pokémon falls asleep. */
export const SLEEP_MS = 5 * 60_000;
/** Longest gap between two events counted as time spent on an activity, in the statistics. */
export const STALL_MS = 90_000;
/** Silent this long, a turn that never ended is taken for a killed agent: it no longer counts as at work. */
export const DEAD_MS = 6 * 60 * 60_000;
/** Finished sub-agents stay visible this long so the recall animation can play. */
export const LINGER_MS = 8_000;
/** Sub-agents without completion signal are considered done after this much silence. */
export const ORPHAN_MS = 10 * 60_000;
/** Ended background tasks stay this long, so their machine can show the outcome and fade out. */
export const TASK_LINGER_MS = 20_000;
/** Background tasks kept per agent, at most; the oldest ended ones go first. */
const MAX_TASKS = 12;

export interface SubagentMeta {
  agentType?: string;
  description?: string;
  toolUseId?: string;
  spawnDepth?: number;
  finished?: boolean;
}

interface Pending {
  name: string;
  t: number;
  action: Action;
  /** A stop or kill call aimed at this background task. */
  stops?: string;
  /** Silence after which this call may be a permission prompt, decided when it starts; undefined: never guessed. */
  askMs?: number;
}

interface Agent extends Omit<AgentView, 'activity' | 'maybeWaiting' | 'tool' | 'detail' | 'xp' | 'level'> {
  pending: Map<string, Pending>;
  turnEnded: boolean;
  lastUsageId?: string;
  background: boolean;
  promptSeen: boolean;
  /** Time of the prompt that set `task`. */
  taskAt?: number;
  /** Todos seen turning completed, over every todo list of the agent. */
  todosDone: number;
  /** Id in the sub-agent's transcript file name, which hook events use. */
  fileId?: string;
  /** A hook said this agent asks the user for a permission, at this time; cleared by any later activity. */
  askedAt?: number;
  /** Text of that permission prompt, when the hook gave one. */
  askedText?: string;
  /** Time of the newest transcript event, which hook events are checked against. */
  heardAt?: number;
  /** A hook said the turn ended at this time: older transcript lines do not wake the agent again. */
  stoppedAt?: number;
  /** Permission mode of the session, from its transcript (sub-agent transcripts do not carry it). */
  mode?: string;
  /** Transcript each background task was started from. */
  taskFrom: Map<string, string>;
  /** A person sent one of its turns (true), or only a program did (false), as far as the transcript tells. */
  human?: boolean;
  /** Transcript of the newest event read, and its time: a resumed session writes to a new one. */
  liveFrom?: string;
  liveAt?: number;
}

/** Transcript events from before a hook's stop event do not reopen the turn. */
const afterStop = (a: Agent, t: number): boolean => a.stoppedAt === undefined || t > a.stoppedAt;
/** Input fields that point at an existing background task. */
const TASK_REFS = ['task_id', 'shell_id', 'bash_id'] as const;

const MAX_HISTORY = 25;
const MAX_FILES = 15;

/** Children grouped under their parent, roots first. */
export function tree(agents: AgentView[]): { agent: AgentView; level: number }[] {
  const kids = new Map<string | undefined, AgentView[]>();
  const ids = new Set(agents.map((a) => a.id));
  for (const a of agents) {
    const parent = a.parentId && ids.has(a.parentId) ? a.parentId : undefined;
    kids.set(parent, [...(kids.get(parent) ?? []), a]);
  }
  const out: { agent: AgentView; level: number }[] = [];
  const walk = (parent: string | undefined, level: number) => {
    for (const a of (kids.get(parent) ?? []).sort((x, y) => x.startedAt - y.startedAt)) {
      out.push({ agent: a, level });
      walk(a.id, level + 1);
    }
  };
  walk(undefined, 0);
  return out;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function todoStatus(s: unknown): Todo['status'] {
  return s === 'completed' || s === 'in_progress' ? s : 'pending';
}

export class AgentStore {
  /** Also show the sessions only a program drives. */
  showPrograms = false;
  private readonly agents = new Map<string, Agent>();
  /** Spawning tool id to the id of the agent that issued it. */
  private readonly spawners = new Map<string, string>();
  /** Sessions a hook event came from. */
  private readonly hooked = new Set<string>();
  /** A resumed session to the session it continues, which keeps the same Pokémon. */
  private readonly aliases = new Map<string, string>();
  /** A resumed session whose earlier session is not in the lab yet, to that session. */
  private readonly waiting = new Map<string, string>();

  private create(id: string, sessionId: string, t: number, patch: Partial<Agent>): Agent {
    const a: Agent = {
      id,
      sessionId,
      depth: 0,
      kind: 'orchestrator',
      title: `Session ${sessionId.slice(0, 8)}`,
      todos: [],
      files: [],
      history: [],
      tokens: { output: 0, context: 0 },
      startedAt: t,
      lastEventAt: t,
      toolCount: 0,
      errorCount: 0,
      toolsUsed: {},
      activityMs: {},
      todosDone: 0,
      tasks: [],
      taskFrom: new Map(),
      pending: new Map(),
      turnEnded: false,
      background: false,
      promptSeen: false,
      ...patch,
    };
    this.agents.set(id, a);
    return a;
  }

  /** Whether an agent of the session is still at work: a turn not ended, a tool running or a question asked. */
  busy(sessionId: string, now = Date.now()): boolean {
    for (const a of this.agents.values()) {
      if (a.sessionId === sessionId && a.doneAt === undefined && now - a.lastEventAt <= DEAD_MS && (!a.turnEnded || a.pending.size > 0 || a.askedAt !== undefined)) return true;
    }
    return false;
  }

  /** Sessions that resumed ones continue but that are not loaded yet. */
  awaited(): string[] {
    return [...new Set(this.waiting.values())];
  }

  ensureSession(sessionId: string, t = Date.now()): string {
    const id = this.resolve(sessionId);
    if (this.agents.has(id)) return id;
    // a resumed session read before the one it continues hands its agent over to it
    const resumed = [...this.waiting].find(([, from]) => from === id)?.[0];
    const a = resumed && this.agents.get(resumed);
    if (a) {
      this.agents.delete(a.id);
      this.handOver(a.id, id);
      [a.id, a.sessionId] = [id, id];
      this.agents.set(id, a);
    } else this.create(id, id, t, {});
    return id;
  }

  /** The other ids of an agent: the sessions merged into it, resumed ones and those they continue. */
  formerIds(id: string): string[] {
    return [...this.aliases.keys()].filter((k) => k !== id && this.resolve(k) === id);
  }

  /** The session a resumed session continues, or the session itself. */
  resolve(sessionId: string): string {
    const seen = new Set<string>();
    let id = sessionId;
    while (this.aliases.has(id) && !seen.has(id)) {
      seen.add(id);
      id = this.aliases.get(id)!;
    }
    return id;
  }

  /** Id of the sub-agent started by tool call `toolId`: the one already known under any id of its session, or a new one. */
  private subId(sessionId: string, toolId: string): string {
    const session = this.resolve(sessionId);
    for (const s of [session, sessionId, ...this.formerIds(session)]) if (this.agents.has(`${s}/${toolId}`)) return `${s}/${toolId}`;
    return `${session}/${toolId}`;
  }

  /**
   * A resumed session takes over the session it continues directly: same agent, so same Pokémon,
   * nickname and level. An earlier session that is not in the lab is waited for, not created, so a
   * long chain of resumes does not change the Pokémon of the one on screen.
   */
  private continueSession(agentId: string, from: string): void {
    const a = this.agents.get(agentId);
    const target = this.resolve(from);
    if (!a || a.kind !== 'orchestrator' || a.id !== a.sessionId || target === agentId) return;
    const host = this.agents.get(target);
    if (!host) {
      this.waiting.set(agentId, target);
      return;
    }
    if (!a.title.startsWith('Session ')) host.title = a.title;
    this.agents.delete(agentId);
    this.handOver(agentId, target);
  }

  /** Everything that pointed at a session now points at the one that replaces it. */
  private handOver(from: string, to: string): void {
    this.aliases.set(from, to);
    this.waiting.delete(from);
    for (const a of this.agents.values()) {
      if (a.parentId === from) a.parentId = to;
      if (a.sessionId === from) a.sessionId = to;
    }
    for (const [tool, owner] of this.spawners) if (owner === from) this.spawners.set(tool, to);
    if (this.hooked.delete(from)) this.hooked.add(to);
  }

  /** Registers a sub-agent transcript found on disk and returns its agent id. */
  ensureSubagent(sessionId: string, fileAgentId: string, meta: SubagentMeta, t = Date.now()): string {
    const id = this.subId(sessionId, meta.toolUseId ?? fileAgentId);
    let a = this.agents.get(id);
    if (!a) {
      const parentId = (meta.toolUseId && this.spawners.get(meta.toolUseId)) || this.ensureSession(sessionId, t);
      const parent = this.agents.get(parentId);
      a = this.create(id, this.resolve(sessionId), t, {
        kind: 'subagent',
        parentId,
        depth: meta.spawnDepth ?? (parent?.depth ?? 0) + 1,
        title: meta.description || meta.agentType || 'Sub-agent',
      });
    }
    a.fileId = fileAgentId;
    if (meta.agentType) a.agentType = meta.agentType;
    if (meta.spawnDepth) a.depth = meta.spawnDepth;
    if (meta.finished && a.doneAt === undefined) a.doneAt = Math.max(t, a.lastEventAt);
    return id;
  }

  apply(agentId: string, events: TranscriptEvent[]): void {
    for (const e of events) {
      if (e.kind === 'derived') {
        this.continueSession(agentId, e.from);
        continue;
      }
      const a = this.agents.get(this.resolve(agentId));
      if (a) this.applyOne(a, e, agentId);
    }
  }

  /** `source` is the transcript the event comes from. */
  private applyOne(a: Agent, e: TranscriptEvent, source: string): void {
    if ('t' in e && e.t) {
      if (e.t >= (a.liveAt ?? 0) && source !== a.liveFrom) {
        // a task left running in an older transcript died with the process that wrote it, unreported.
        // ponytail: also ends one that survived a compaction in the same process; its later notice is then a no-op
        if (a.liveFrom) for (const task of a.tasks) if (a.taskFrom.get(task.id) !== source) endTask(a, task.id, e.t, false);
        a.liveFrom = source;
      }
      if (source === a.liveFrom) a.liveAt = Math.max(a.liveAt ?? 0, e.t);
      track(a, e.t);
      a.lastEventAt = Math.max(a.lastEventAt, e.t);
      a.heardAt = Math.max(a.heardAt ?? 0, e.t);
      a.startedAt = Math.min(a.startedAt, e.t);
      if (a.askedAt !== undefined && e.t > a.askedAt) a.askedAt = undefined;
    }
    switch (e.kind) {
      case 'title':
        if (a.kind === 'orchestrator' && e.title.trim()) a.title = clip(e.title.trim(), 60);
        return;
      case 'origin':
        if (a.kind === 'orchestrator' && a.human !== true) a.human = e.human;
        return;
      case 'context':
        if (e.cwd) a.cwd = e.cwd;
        if (e.branch) a.branch = e.branch;
        if (e.mode) a.mode = e.mode;
        return;
      case 'prompt':
        if (afterStop(a, e.t)) a.turnEnded = false;
        // a resumed session can be read before the one it continues: an older prompt keeps the newer task
        if (a.kind === 'orchestrator' && e.t >= (a.taskAt ?? 0)) [a.task, a.taskAt] = [clip(e.text, 240), e.t];
        else if (!a.task) a.task = clip(e.text, 240);
        if (!a.promptSeen && a.kind === 'orchestrator' && a.title.startsWith('Session ')) a.title = clip(e.text, 48);
        a.promptSeen = true;
        return;
      case 'interrupt':
        a.pending.clear();
        a.turnEnded = true;
        a.turnEndedAt = e.t;
        return;
      case 'thinking':
      case 'text':
        if (afterStop(a, e.t)) a.turnEnded = false;
        return;
      case 'usage':
        if (e.model) a.model = e.model;
        if (e.messageId !== a.lastUsageId) {
          a.lastUsageId = e.messageId;
          a.tokens.output += e.output;
          a.tokens.context = e.context;
        }
        return;
      case 'turnEnd':
        if (a.pending.size === 0) {
          a.turnEnded = true;
          a.turnEndedAt = e.t;
        }
        return;
      case 'tool':
        this.onTool(a, e);
        return;
      case 'result':
        this.onResult(a, e, source);
        return;
      case 'notice':
        if (!e.status) return;
        endTask(a, e.task, e.t, e.status === 'failed');
        // a sub-agent run in the background reports its end here: its own transcript may end on a tool result
        if (e.toolUseId) {
          // ponytail: a sub-agent resumed later by a message stays done; reopen it on new lines if that shows up
          const sub = this.agents.get(this.subId(a.sessionId, e.toolUseId));
          if (sub?.kind === 'subagent' && sub.doneAt === undefined) sub.doneAt = Math.max(e.t, sub.lastEventAt);
        }
        return;
    }
  }

  private onTool(a: Agent, e: Extract<TranscriptEvent, { kind: 'tool' }>): void {
    a.toolCount++;
    a.toolsUsed[e.name] = (a.toolsUsed[e.name] ?? 0) + 1;
    const activity = activityOf(e.name);
    const action: Action = { tool: e.name, detail: detailOf(e.name, e.input), activity, t: e.t };
    const ref = TASK_REFS.map((k) => e.input[k]).find((v): v is string => typeof v === 'string' && a.tasks.some((task) => task.id === v));
    // reading a task's output, stopping it or starting one sends the Pokémon to the basement
    if (ref || (e.input.run_in_background === true && !isSpawnTool(e.name))) a.bgAt = e.t;
    if (afterStop(a, e.t)) {
      a.turnEnded = false;
      const mode = a.mode ?? this.agents.get(a.sessionId)?.mode;
      a.pending.set(e.id, { name: e.name, t: e.t, action, stops: ref && /stop|kill/i.test(e.name) ? ref : undefined, askMs: permissionWaitMs(e.name, e.input, mode) });
    }
    a.history.push(action);
    if (a.history.length > MAX_HISTORY) a.history.shift();

    const file = e.input.file_path ?? e.input.notebook_path;
    if (typeof file === 'string' && file) {
      const touch: FileTouch = { path: file, write: activity === 'writing', t: e.t };
      const prev = a.files.find((f) => f.path === file);
      if (prev?.write) touch.write = true;
      a.files = [touch, ...a.files.filter((f) => f.path !== file)].slice(0, MAX_FILES);
    }

    const list = todoList(e.input);
    if (list) {
      const completed = () => a.todos.filter((t) => t.status === 'completed').length;
      const before = completed();
      a.todos = list.map((i) => {
        const item = i as Record<string, unknown>;
        return { text: clip(cleanText(String(item.content ?? item.activeForm ?? '')), 120), status: todoStatus(item.status) };
      });
      // a fresh list with fewer completed items takes nothing back
      a.todosDone += Math.max(0, completed() - before);
    }

    if (isSpawnTool(e.name)) {
      this.spawners.set(e.id, a.id);
      const prompt = typeof e.input.prompt === 'string' ? cleanText(e.input.prompt) : '';
      const spawn: Partial<Agent> = {
        kind: 'subagent',
        parentId: a.id,
        depth: a.depth + 1,
        agentType: typeof e.input.subagent_type === 'string' ? e.input.subagent_type : 'general-purpose',
        title: clip(action.detail || 'Sub-agent', 60),
        task: prompt ? clip(prompt, 240) : undefined,
        background: e.input.run_in_background === true,
      };
      const id = this.subId(a.sessionId, e.id);
      const known = this.agents.get(id);
      // The sub-agent file may have been seen before this tool call was parsed: complete it.
      if (known) Object.assign(known, { ...spawn, agentType: known.agentType ?? spawn.agentType, task: known.task ?? spawn.task });
      else this.create(id, a.sessionId, e.t, spawn);
    }
  }

  private onResult(a: Agent, e: Extract<TranscriptEvent, { kind: 'result' }>, source: string): void {
    const p = a.pending.get(e.id);
    if (p) {
      a.pending.delete(e.id);
      p.action.ms = Math.max(0, e.t - p.t);
      if (e.error) p.action.error = true;
      if (p.stops && !e.error) endTask(a, p.stops, e.t, false);
      if (e.task && !isSpawnTool(p.name) && !a.tasks.some((task) => task.id === e.task)) {
        a.tasks.push({ id: e.task, label: p.action.detail || p.name, kind: /monitor/i.test(p.name) ? 'monitor' : 'shell', startedAt: e.t });
        a.taskFrom.set(e.task, source);
        // read after the newer transcript that continues it: already over
        if (a.liveFrom !== source) endTask(a, e.task, a.liveAt ?? e.t, false);
        a.bgAt = e.t;
        // ended tasks make room first, then the oldest running ones
        while (a.tasks.length > MAX_TASKS) a.tasks.splice(Math.max(0, a.tasks.findIndex((task) => task.endedAt !== undefined)), 1);
      }
    }
    if (e.error) {
      a.errorCount++;
      a.lastErrorAt = e.t;
    }
    const child = this.agents.get(this.subId(a.sessionId, e.id));
    if (child && e.async) child.background = true;
    if (child && !child.background && child.doneAt === undefined) child.doneAt = e.t;
  }

  removeSession(sessionId: string): void {
    // its resumed transcripts forget it too: coming back, the newest one waits for the chain to be read again
    for (const k of this.formerIds(sessionId)) this.aliases.delete(k);
    for (const [id, a] of this.agents) if (a.sessionId === sessionId) this.agents.delete(id);
    this.hooked.delete(sessionId);
    this.waiting.delete(sessionId);
    for (const [tool, owner] of this.spawners) if (owner === sessionId || owner.startsWith(sessionId + '/')) this.spawners.delete(tool);
  }

  sessions(): string[] {
    return [...this.agents.values()].filter((a) => a.kind === 'orchestrator').map((a) => a.id);
  }

  snapshot(now = Date.now()): AgentView[] {
    return this.views(now, false);
  }

  /** Every agent, finished sub-agents that left the lab included, for the session statistics. */
  all(now = Date.now()): AgentView[] {
    return this.views(now, true);
  }

  private views(now: number, all: boolean): AgentView[] {
    // finished sub-agents stay in the map after they leave the lab, so their parents keep the experience
    const kids = new Map<string, number>();
    for (const a of this.agents.values()) if (a.parentId && a.doneAt !== undefined) kids.set(a.parentId, (kids.get(a.parentId) ?? 0) + 1);
    // sessions only a program drives (a plugin's background agent, a script) are not the user's agents
    const programs = new Set<string>();
    if (!this.showPrograms) for (const a of this.agents.values()) if (a.kind === 'orchestrator' && a.human === false) programs.add(a.id);
    const out: AgentView[] = [];
    for (const a of this.agents.values()) {
      if (programs.has(a.sessionId) || programs.has(a.id)) continue;
      // a parent still waiting on its Agent call tells the sub-agent is at work, however long it stays silent
      // (a sub-agent's id ends with the id of that call)
      const awaitedBy = a.parentId !== undefined && this.agents.get(a.parentId)?.pending.has(a.id.slice(a.sessionId.length + 1));
      if (a.kind === 'subagent' && a.doneAt === undefined && !awaitedBy && now - a.lastEventAt > ORPHAN_MS) a.doneAt = a.lastEventAt;
      if (!all && a.doneAt !== undefined && now - a.doneAt > LINGER_MS) continue;
      a.tasks = a.tasks.filter((task) => task.endedAt === undefined || now - task.endedAt <= TASK_LINGER_MS);
      out.push(view(a, now, kids.get(a.id) ?? 0, this.hooked.has(a.sessionId)));
    }
    return out;
  }

  /** Merges a lifecycle event from the CLI hooks; events older than the transcript activity they target are ignored. */
  hook(e: HookEvent): void {
    const session = this.resolve(e.session);
    const o = this.agents.get(session);
    if (!o || o.kind !== 'orchestrator') return;
    this.hooked.add(session);
    const team = [...this.agents.values()].filter((a) => a.sessionId === session && a.doneAt === undefined);
    switch (e.event) {
      case 'Notification': {
        if (!isPermissionPrompt(e)) return;
        // the prompt names no agent: the one whose newest tool call is still pending asks
        let who = o;
        let newest = -1;
        for (const a of team) for (const p of a.pending.values()) if (p.t > newest) [who, newest] = [a, p.t];
        if (e.t >= (who.heardAt ?? 0)) [who.askedAt, who.askedText] = [e.t, e.message];
        return;
      }
      case 'UserPromptSubmit':
        for (const a of team) a.askedAt = undefined;
        if (e.t < (o.heardAt ?? 0)) return;
        o.turnEnded = false;
        o.lastEventAt = e.t;
        return;
      case 'Stop':
      case 'SessionEnd':
        if (e.t < (o.heardAt ?? 0)) return;
        o.askedAt = undefined;
        o.pending.clear();
        o.turnEnded = true;
        o.turnEndedAt = o.stoppedAt = o.lastEventAt = e.t;
        return;
      case 'SubagentStop': {
        const running = team.filter((a) => a.kind === 'subagent');
        // without an id, only a lone sub-agent can be told apart
        const sub = e.agent ? running.find((a) => a.fileId === e.agent) : running.length === 1 ? running[0] : undefined;
        if (!sub) return;
        sub.askedAt = undefined;
        sub.doneAt = Math.max(e.t, sub.lastEventAt);
        return;
      }
    }
  }
}

/** With hooks, `hooked` is set: permission prompts are known exactly and the timing guess is left out. */
function view(a: Agent, now: number, kidsDone: number, hooked: boolean): AgentView {
  const { pending, turnEnded, lastUsageId, background, promptSeen, todosDone, fileId, askedAt, askedText, stoppedAt, heardAt, mode, taskFrom, liveFrom, liveAt, ...rest } = a;
  const xp = xpOf({ toolCount: a.toolCount, todosDone, kidsDone });
  let activity: Activity = 'thinking';
  let maybeWaiting = false;
  let current: Pending | undefined;
  for (const p of pending.values()) if (!current || p.t >= current.t) current = p;

  if (a.doneAt !== undefined) activity = 'done';
  else if (askedAt !== undefined) activity = 'waiting';
  else if (now - a.lastEventAt > DEAD_MS) activity = 'sleeping';
  else if (current) {
    activity = current.action.activity;
    const ms = current.askMs;
    maybeWaiting = !hooked && activity !== 'waiting' && ms !== undefined && now - current.t > ms && now - a.lastEventAt > ms;
  } else if (turnEnded) {
    // only an ended turn ends the thinking: a long think writes nothing until it is done
    activity = now - a.lastEventAt > SLEEP_MS ? 'sleeping' : 'idle';
  }
  return {
    ...rest,
    ...(askedAt !== undefined && askedText ? { question: askedText } : {}),
    xp,
    level: levelOf(xp),
    activity,
    maybeWaiting,
    tool: current?.name,
    detail: current?.action.detail,
    todos: [...a.todos],
    files: [...a.files],
    history: a.history.map((h) => ({ ...h })),
    tokens: { ...a.tokens },
    toolsUsed: { ...a.toolsUsed },
    activityMs: { ...a.activityMs },
    tasks: a.tasks.map((task) => ({ ...task })),
  };
}

/**
 * Gives the time since the previous transcript event to what the agent was doing meanwhile; idle time is not counted.
 * ponytail: the newest pending tool wins when several run at once, and the stretch since the last event is only counted at the next one.
 */
function track(a: Agent, t: number): void {
  if (a.heardAt === undefined || t <= a.heardAt) return;
  let newest: Pending | undefined;
  for (const p of a.pending.values()) if (!newest || p.t >= newest.t) newest = p;
  const activity: Activity | undefined = a.askedAt !== undefined ? 'waiting' : newest ? newest.action.activity : a.turnEnded ? undefined : 'thinking';
  if (activity) a.activityMs[activity] = (a.activityMs[activity] ?? 0) + Math.min(t - a.heardAt, STALL_MS);
}

function endTask(a: Agent, id: string, t: number, failed: boolean): void {
  const task = a.tasks.find((task) => task.id === id);
  if (!task || task.endedAt !== undefined) return;
  task.endedAt = t;
  if (failed) task.failed = true;
}
