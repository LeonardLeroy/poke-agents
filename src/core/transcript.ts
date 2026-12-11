/** Normalizes agent transcript JSONL lines into a small set of events. */

export type TranscriptEvent =
  | { kind: 'title'; title: string }
  /** The session continues an earlier one (resumed, compacted or forked). */
  | { kind: 'derived'; from: string }
  | { kind: 'context'; cwd?: string; branch?: string; mode?: string }
  | { kind: 'prompt'; text: string; t: number }
  /** Who sent a turn: a person, or a program driving the agent CLI (a plugin's background session, a script). */
  | { kind: 'origin'; human: boolean }
  | { kind: 'interrupt'; t: number }
  | { kind: 'thinking'; t: number }
  | { kind: 'text'; text: string; t: number }
  | { kind: 'tool'; id: string; name: string; input: Record<string, unknown>; t: number }
  /** `task` names the background task the call started: a command sent to the background, a monitor. */
  | { kind: 'result'; id: string; error: boolean; async?: boolean; task?: string; t: number }
  /** A background task reported back: an end when `status` is set, else one event of a monitor. */
  /** A background task or sub-agent reporting back; `toolUseId` is the call that started it, for a sub-agent. */
  | { kind: 'notice'; task: string; status?: string; toolUseId?: string; t: number }
  | { kind: 'usage'; messageId: string; model?: string; output: number; context: number; t: number }
  | { kind: 'turnEnd'; t: number };

/** Cheap pre-filter so huge request dumps are not parsed for nothing. */
export const RELEVANT_LINE = /"type":"(assistant|user|custom-title|agent-name|summary|derived-from|queued_command)"/;

const TAG_BLOCKS = /<(system-reminder|local-command-stdout|local-command-stderr|command-message|command-args)>[\s\S]*?<\/\1>/g;

/** Strips injected tags and collapses whitespace, keeping what a human typed. */
export function cleanText(raw: string): string {
  return raw
    .replace(TAG_BLOCKS, ' ')
    .replace(/<\/?[a-zA-Z][\w-]*(\s[^>]*)?>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const NOTICE = /^\s*<task-notification>/;
const tagOf = (text: string, tag: string) => new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(text)?.[1]?.trim() || undefined;

const SYNTHETIC = /^\s*(<command-|<local-command|Caveat:|\[Request interrupted)/;

type Json = Record<string, any>;

export function parseLine(line: string): TranscriptEvent[] {
  let o: Json;
  try {
    o = JSON.parse(line);
  } catch {
    return [];
  }
  if (!o || typeof o !== 'object') return [];
  const t = typeof o.timestamp === 'string' ? Date.parse(o.timestamp) || 0 : 0;
  const out: TranscriptEvent[] = [];

  if (o.type === 'custom-title' && typeof o.customTitle === 'string') return [{ kind: 'title', title: o.customTitle }];
  if (o.type === 'agent-name' && typeof o.agentName === 'string') return [{ kind: 'title', title: o.agentName }];
  if (o.type === 'summary' && typeof o.summary === 'string') return [{ kind: 'title', title: o.summary }];
  if (o.type === 'derived-from' && Array.isArray(o.sessions)) {
    // the list grows with every resume; its last compaction or fork names the session continued directly
    const ids = o.sessions.filter((s: Json) => typeof s?.id === 'string' && s.id !== o.sessionId);
    const parent = ids.filter((s: Json) => s.via !== 'launch').at(-1) ?? ids.at(-1);
    return parent ? [{ kind: 'derived', from: parent.id }] : [];
  }
  // a background task that ends while the agent is busy is reported as a queued command attached to its turn
  if (o.type === 'attachment') {
    const prompt = o.attachment?.type === 'queued_command' && typeof o.attachment.prompt === 'string' ? o.attachment.prompt : '';
    const id = NOTICE.test(prompt) ? tagOf(prompt, 'task-id') : undefined;
    const status = id && tagOf(prompt, 'status');
    const call = id && tagOf(prompt, 'tool-use-id');
    return id ? [{ kind: 'notice', task: id, ...(status ? { status } : {}), ...(call ? { toolUseId: call } : {}), t }] : [];
  }
  if ((o.type !== 'assistant' && o.type !== 'user') || o.isMeta) return [];

  if (typeof o.cwd === 'string' || typeof o.gitBranch === 'string' || typeof o.permissionMode === 'string') {
    const mode = typeof o.permissionMode === 'string' ? o.permissionMode : undefined;
    out.push({ kind: 'context', cwd: o.cwd, branch: o.gitBranch || undefined, ...(mode ? { mode } : {}) });
  }
  const content = o.message?.content;

  if (o.type === 'assistant') {
    const msg = o.message ?? {};
    for (const b of Array.isArray(content) ? content : []) {
      if (b?.type === 'tool_use' && typeof b.id === 'string' && typeof b.name === 'string') {
        out.push({ kind: 'tool', id: b.id, name: b.name, input: b.input && typeof b.input === 'object' ? b.input : {}, t });
      } else if (b?.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
        out.push({ kind: 'text', text: cleanText(b.text), t });
      } else if (b?.type === 'thinking' || b?.type === 'redacted_thinking') {
        out.push({ kind: 'thinking', t });
      }
    }
    const u = msg.usage;
    if (u && typeof msg.id === 'string') {
      const n = (k: string) => (typeof u[k] === 'number' ? u[k] : 0);
      out.push({
        kind: 'usage',
        messageId: msg.id,
        model: typeof msg.model === 'string' ? msg.model : undefined,
        output: n('output_tokens'),
        context: n('input_tokens') + n('cache_read_input_tokens') + n('cache_creation_input_tokens'),
        t,
      });
    }
    if (msg.stop_reason && msg.stop_reason !== 'tool_use') out.push({ kind: 'turnEnd', t });
    return out;
  }

  // a person or a program: told by the turn's origin, or by the entry point on versions that do not write it
  if (o.turnOrigin === 'human' || o.turnOrigin === 'sdk') out.push({ kind: 'origin', human: o.turnOrigin === 'human' });
  else if (o.turnOrigin === undefined && typeof o.entrypoint === 'string' && typeof content === 'string') out.push({ kind: 'origin', human: !o.entrypoint.startsWith('sdk-') });

  // user line: tool results or typed prompts
  let typed = '';
  if (typeof content === 'string') typed = content;
  // a background agent answers its spawn call at once: that result is a launch, not an end
  const launched = o.toolUseResult?.status === 'async_launched';
  // a shell sent to the background (by its flag or after a timeout) names its task, so does a monitor
  const r = o.toolUseResult;
  const task = typeof r?.backgroundTaskId === 'string' ? r.backgroundTaskId : typeof r?.taskId === 'string' && !launched ? r.taskId : undefined;
  for (const b of Array.isArray(content) ? content : []) {
    if (b?.type === 'tool_result' && typeof b.tool_use_id === 'string') {
      out.push({ kind: 'result', id: b.tool_use_id, error: b.is_error === true, ...(launched ? { async: true } : {}), ...(task ? { task } : {}), t });
    } else if (b?.type === 'text' && typeof b.text === 'string') {
      typed += (typed ? '\n' : '') + b.text;
    }
  }
  if (NOTICE.test(typed)) {
    // a background task reporting back is not something a human typed
    const id = tagOf(typed, 'task-id');
    const status = tagOf(typed, 'status');
    const call = tagOf(typed, 'tool-use-id');
    if (id) out.push({ kind: 'notice', task: id, ...(status ? { status } : {}), ...(call ? { toolUseId: call } : {}), t });
  } else if (typed) {
    if (/^\s*\[Request interrupted/.test(typed)) out.push({ kind: 'interrupt', t });
    else if (o.origin?.kind === 'human' || o.isSidechain || !SYNTHETIC.test(typed)) {
      const text = cleanText(typed);
      if (text) out.push({ kind: 'prompt', text, t });
    }
  }
  return out;
}
