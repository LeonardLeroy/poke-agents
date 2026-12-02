import type { Dirent } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AgentStore, type SubagentMeta } from '../core/agents.ts';
import { parseLine, RELEVANT_LINE } from '../core/transcript.ts';
import type { AgentView } from '../shared/protocol.ts';

export interface WatchOptions {
  /** Extra transcript roots from the settings (`~` allowed). */
  roots: string[];
  activeMs: number;
  scope: 'workspace' | 'all';
  workspaceFolders: string[];
}

interface Tail {
  file: string;
  agentId: string;
  sessionId: string;
  offset: number;
  rest: Buffer;
  skipPartial: boolean;
  meta?: string;
}

/** Files above this size are read from their last part only on first sight. */
const BIG_FILE = 8 * 1024 * 1024;
const BIG_FILE_TAIL = 2 * 1024 * 1024;
const MAX_READ = 4 * 1024 * 1024;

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
  private roots: string[] = [];
  private rootsAt = 0;
  private timers: ReturnType<typeof setInterval>[] = [];
  private busy = false;
  private readonly options: () => WatchOptions;
  private readonly onChange: (agents: AgentView[]) => void;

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

    for (const root of this.roots) {
      for (const project of await readdir(root)) {
        if (!project.isDirectory() || (keys && !matchesProject(project.name, keys))) continue;
        const projectDir = path.join(root, project.name);
        for (const f of await readdir(projectDir)) {
          if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
          const file = path.join(projectDir, f.name);
          const stat = await fs.stat(file).catch(() => undefined);
          if (!stat || now - stat.mtimeMs > opts.activeMs) continue;
          const sessionId = f.name.slice(0, -'.jsonl'.length);
          live.add(sessionId);
          this.track(file, sessionId, this.store.ensureSession(sessionId, stat.mtimeMs), stat.size);
          await this.scanSubagents(path.join(projectDir, sessionId, 'subagents'), sessionId, now, opts.activeMs);
        }
      }
    }
    for (const [file, tail] of this.tails) {
      if (!live.has(tail.sessionId)) this.tails.delete(file);
    }
    for (const sessionId of this.store.sessions()) if (!live.has(sessionId)) this.store.removeSession(sessionId);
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
      this.track(file, sessionId, agentId, stat.size).meta = metaText;
    }
  }

  private track(file: string, sessionId: string, agentId: string, size: number): Tail {
    let tail = this.tails.get(file);
    if (!tail) {
      const big = size > BIG_FILE;
      tail = { file, sessionId, agentId, offset: big ? size - BIG_FILE_TAIL : 0, rest: Buffer.alloc(0), skipPartial: big };
      this.tails.set(file, tail);
    }
    return tail;
  }

  async poll(): Promise<void> {
    for (const tail of this.tails.values()) {
      const lines = await readNewLines(tail).catch(() => []);
      if (!lines.length) continue;
      const events = lines.filter((l) => RELEVANT_LINE.test(l)).flatMap(parseLine);
      this.store.apply(tail.agentId, events);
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
    let lines = data.subarray(0, end).toString('utf8').split('\n');
    if (tail.skipPartial) {
      lines = lines.slice(1);
      tail.skipPartial = false;
    }
    return lines.filter((l) => l.length > 1);
  } finally {
    await handle.close();
  }
}
