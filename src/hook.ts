/**
 * Hook script the agent CLI runs on lifecycle events, built to `dist/hook.cjs`. Usage: `node hook.cjs <spool folder>`.
 * Reads the event JSON on stdin, keeps the few fields the lab needs and appends them as one line to
 * `<spool>/<session>.jsonl`. It never prints, never fails and never takes long: the CLI must not notice it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HOOK_EVENTS, type HookEvent, type HookEventName } from './core/hooks.ts';

/** Bigger events are dropped: ours are a few hundred bytes. */
const MAX_INPUT = 64 * 1024;

const done = () => process.exit(0);
process.on('uncaughtException', done);
setTimeout(done, 2000);

const str = (v: unknown, max: number) => (typeof v === 'string' && v ? v.slice(0, max) : undefined);

function write(raw: string): void {
  const spool = process.argv[2];
  const o = JSON.parse(raw);
  if (!spool || !o || typeof o !== 'object' || !HOOK_EVENTS.includes(o.hook_event_name)) return;
  const session = str(o.session_id, 200);
  const file = session?.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 100);
  if (!session || !file) return;
  const transcript = str(o.agent_transcript_path, 1000);
  const e: HookEvent = {
    event: o.hook_event_name as HookEventName,
    session,
    t: Date.now(),
    message: str(o.message, 300),
    kind: str(o.notification_type, 60),
    agent: str(o.agent_id, 200) ?? (transcript && path.basename(transcript).replace(/^agent-/, '').replace(/\.jsonl$/, '')),
  };
  fs.mkdirSync(spool, { recursive: true });
  fs.appendFileSync(path.join(spool, `${file}.jsonl`), JSON.stringify(e) + '\n');
}

const chunks: Buffer[] = [];
let size = 0;
process.stdin.on('data', (c: Buffer) => {
  size += c.length;
  if (size > MAX_INPUT) done();
  chunks.push(c);
});
process.stdin.on('end', () => {
  try {
    write(Buffer.concat(chunks).toString('utf8'));
  } catch {
    // a broken event or an unwritable spool: the CLI goes on as if we were not there
  }
  done();
});
process.stdin.on('error', done);
