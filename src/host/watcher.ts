import type { Dirent } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AgentStore, type SubagentMeta } from '../core/agents.ts';
import { parseHookLine } from '../core/hooks.ts';
import { parseLine, RELEVANT_LINE } from '../core/transcript.ts';
import type { AgentView } from '../shared/protocol.ts';

export interface WatchOptions {
  /** Extra transcript roots from the settings (`~` allowed). */
  roots: string[];
  activeMs: number;
  /** Sessions already in the lab never leave it: `activeMs` only tells which ones come in. */
  keep?: boolean;
  scope: 'workspace' | 'all';
  workspaceFolders: string[];
  /** Folder the hook script of the agent CLI appends its events to, when hooks are used. */
  spool?: string;
}

interface Tail {
  file: string;
  agentId: string;
  sessionId: string;
  offset: number;
  rest: Buffer;
  meta?: string;
}

/** Transcripts are read in chunks of this size, a long one seen for the first time in several. */
const MAX_READ = 4 * 1024 * 1024;
/** Spool files untouched for this long are deleted. */
const SPOOL_KEEP_MS = 24 * 60 * 60_000;

const readdir = (dir: string): Promise<Dirent[]> => fs.readdir(dir, { withFileTypes: true }).catch(() => []);

/** Project folders are named after their working directory with every non alphanumeric character replaced. */
export const projectKey = (folder: string): string => folder.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();

const matchesProject = (dirName: string, keys: string[]): boolean => {
  const name = dirName.toLowerCase();
  return keys.some((k) => name === k || name.startsWith(k + '-'));
};

/**
 * Transcript roots: the configured ones plus every hidden folder of the home directory
 * holding a `projects/<project>/<session>.jsonl` layout.
 */
export async function discoverRoots(extra: string[], home = os.homedir()): Promise<string[]> {
  const roots = new Set(extra.map((p) => path.resolve(p.replace(/^~(?=$|[\\/])/, home))));
  for (const entry of await readdir(home)) {
    if (!entry.isDirectory() || !entry.name.startsWith('.')) continue;
    const dir = path.join(home, entry.name, 'projects');
    for (const project of (await readdir(dir)).filter((d) => d.isDirectory()).slice(0, 25)) {
      if ((await readdir(path.join(dir, project.name))).some((f) => f.name.endsWith('.jsonl'))) {
        roots.add(dir);
        break;
      }
    }
  }
  return [...roots];
}

export class SessionWatcher {
  readonly store = new AgentStore();
  private readonly tails = new Map<string, Tail>();
  /** Spool files of the hook script, read like transcripts. */
  private readonly spools = new Map<string, Tail>();
  /** Idle sessions loaded anyway because a live one continues them: a resumed agent keeps its whole experience. */
  private readonly chained = new Set<string>();
  private roots: string[] = [];
  private rootsAt = 0;
  private timers: ReturnType<typeof setInterval>[] = [];
  private busy = false;
  private readonly options: () => WatchOptions;
  private readonly onChange: (agents: AgentView[]) => void;
  /** Gets every new transcript line, with the agent it belongs to; the live view uses it. */
  onLines?: (agentId: string, lines: string[]) => void;

  constructor(options: () => WatchOptions, onChange: (agents: AgentView[]) => void) {
    this.options = options;
    this.onChange = onChange;
  }

  start(pollMs = 700, scanMs = 4000): void {
    const tick = async (scan: boolean) => {
      if (this.busy) return;
      this.busy = true;
      try {
        if (scan) await this.scan();
        await this.poll();
        if (scan) await this.follow();
      } finally {
        this.busy = false;
      }
      this.onChange(this.store.snapshot());
    };
    void tick(true);
    this.timers.push(setInterval(() => void tick(false), pollMs), setInterval(() => void tick(true), scanMs));
  }

  dispose(): void {
    this.timers.forEach(clearInterval);
    this.timers = [];
  }

  /** Forces a root rediscovery on the next scan (settings changed). */
  refresh(): void {
    this.rootsAt = 0;
  }

  async scan(now = Date.now()): Promise<void> {
    const opts = this.options();
    if (now - this.rootsAt > 60_000) {
      this.roots = await discoverRoots(opts.roots);
      this.rootsAt = now;
    }
    const keys = opts.scope === 'workspace' && opts.workspaceFolders.length ? opts.workspaceFolders.map(projectKey) : null;
    const live = new Set<string>();
    /** The agents live transcripts belong to, once resumed sessions are handed over. */
    const anchors = new Set<string>();
    const known = new Set(this.store.sessions());

    for (const root of this.roots) {
      for (const project of await readdir(root)) {
        if (!project.isDirectory() || (keys && !matchesProject(project.name, keys))) continue;
        const projectDir = path.join(root, project.name);
        for (const f of await readdir(projectDir)) {
          if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
          const file = path.join(projectDir, f.name);
          const stat = await fs.stat(file).catch(() => undefined);
          const sessionId = f.name.slice(0, -'.jsonl'.length);
          // a session at work stays however long it has been silent (a long think writes nothing until it is done),
          // and with `keep` every session already in the lab does
          const id = this.store.resolve(sessionId);
          const stays = this.store.busy(id, now) || (opts.keep === true && known.has(id));
          if (!stat || (now - stat.mtimeMs > opts.activeMs && !this.chained.has(sessionId) && !stays)) continue;
          if (now - stat.mtimeMs <= opts.activeMs) anchors.add(this.store.resolve(sessionId));
          live.add(sessionId);
          live.add(this.store.resolve(sessionId));
          this.track(file, sessionId, this.store.ensureSession(sessionId, stat.mtimeMs));
          await this.scanSubagents(path.join(projectDir, sessionId, 'subagents'), sessionId, now, opts.activeMs);
        }
      }
    }
    for (const [file, tail] of this.tails) {
      if (!live.has(tail.sessionId)) this.tails.delete(file);
    }
    const awaited = new Set(this.store.awaited());
    for (const id of this.chained) if (!anchors.has(this.store.resolve(id)) && !awaited.has(id)) this.chained.delete(id);
    for (const sessionId of this.store.sessions()) if (!live.has(sessionId)) this.store.removeSession(sessionId);
    if (opts.spool) await this.scanSpool(opts.spool, now, opts.activeMs);
  }

  private async scanSpool(dir: string, now: number, activeMs: number): Promise<void> {
    const seen = new Set<string>();
    for (const f of await readdir(dir)) {
      if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
      const file = path.join(dir, f.name);
      const stat = await fs.stat(file).catch(() => undefined);
      if (!stat) continue;
      const age = now - stat.mtimeMs;
      if (age > Math.max(activeMs, SPOOL_KEEP_MS)) await fs.unlink(file).catch(() => undefined);
      if (age > activeMs) continue;
      seen.add(file);
      if (!this.spools.has(file)) this.spools.set(file, { file, sessionId: '', agentId: '', offset: 0, rest: Buffer.alloc(0) });
    }
    for (const file of this.spools.keys()) if (!seen.has(file)) this.spools.delete(file);
  }

  private async scanSubagents(dir: string, sessionId: string, now: number, activeMs: number): Promise<void> {
    for (const f of await readdir(dir)) {
      if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
      const file = path.join(dir, f.name);
      const stat = await fs.stat(file).catch(() => undefined);
      if (!stat) continue;
      const known = this.tails.get(file);
      if (!known && now - stat.mtimeMs > activeMs) continue;
      const fileAgentId = f.name.replace(/^agent-/, '').slice(0, -'.jsonl'.length);
      const metaFile = file.slice(0, -'.jsonl'.length) + '.meta.json';
      const metaText = await fs.readFile(metaFile, 'utf8').catch(() => '');
      if (known && known.meta === metaText) continue;
      let meta: SubagentMeta = {};
      try {
        meta = metaText ? JSON.parse(metaText) : {};
      } catch {
        // meta written while we read it: retry on next scan
      }
      const agentId = this.store.ensureSubagent(sessionId, fileAgentId, meta, stat.mtimeMs);
      this.track(file, sessionId, agentId).meta = metaText;
    }
  }

  private track(file: string, sessionId: string, agentId: string): Tail {
    let tail = this.tails.get(file);
    if (!tail) {
      tail = { file, sessionId, agentId, offset: 0, rest: Buffer.alloc(0) };
      this.tails.set(file, tail);
    }
    return tail;
  }

  /** Loads the idle sessions that live resumed ones continue, back along the chain, before the next snapshot. */
  async follow(now = Date.now()): Promise<void> {
    for (let round = 0; round < 50; round++) {
      const next = this.store.awaited().filter((id) => !this.chained.has(id));
      if (!next.length) return;
      for (const id of next) this.chained.add(id);
      await this.scan(now);
      await this.poll();
    }
  }

  /** The transcripts of an agent, with how far they have been read. */
  transcripts(agentId: string): { file: string; offset: number }[] {
    return [...this.tails.values()].filter((t) => this.store.resolve(t.agentId) === agentId).map(({ file, offset }) => ({ file, offset }));
  }

  async poll(): Promise<void> {
    for (const tail of this.tails.values()) {
      // Every transcript is read to its end before the next snapshot: a long session seen for the first
      // time counts its whole experience, and the lab never replays its old activity.
      let read: number;
      do {
        const from = tail.offset;
        const lines = await readNewLines(tail).catch(() => []);
        read = tail.offset - from;
        if (lines.length) this.onLines?.(this.store.resolve(tail.agentId), lines);
        this.store.apply(tail.agentId, lines.filter((l) => RELEVANT_LINE.test(l)).flatMap(parseLine));
      } while (read === MAX_READ);
    }
    // after the transcripts, so a hook event meets the activity that came before it
    for (const tail of this.spools.values()) {
      for (const line of await readNewLines(tail).catch(() => [])) {
        const e = parseHookLine(line);
        if (e) this.store.hook(e);
      }
    }
  }
}

/** Reads complete lines appended since the last call; safe with partial lines and split UTF-8 sequences. */
export async function readNewLines(tail: Tail): Promise<string[]> {
  const stat = await fs.stat(tail.file);
  if (stat.size < tail.offset) {
    tail.offset = 0;
    tail.rest = Buffer.alloc(0);
  }
  if (stat.size === tail.offset) return [];
  const length = Math.min(stat.size - tail.offset, MAX_READ);
  const handle = await fs.open(tail.file, 'r');
  try {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buf, 0, length, tail.offset);
    tail.offset += bytesRead;
    const data = Buffer.concat([tail.rest, buf.subarray(0, bytesRead)]);
    const end = data.lastIndexOf(10);
    if (end < 0) {
      tail.rest = data;
      return [];
    }
    tail.rest = Buffer.from(data.subarray(end + 1));
    return data.subarray(0, end).toString('utf8').split('\n').filter((l) => l.length > 1);
  } finally {
    await handle.close();
  }
}
