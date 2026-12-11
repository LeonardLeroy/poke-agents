/** Builders for transcript lines in the agent CLI JSONL format (neutral model names only). */

let seq = 0;
const at = (t: number) => new Date(t).toISOString();

export const titleLine = (title: string) => JSON.stringify({ type: 'custom-title', customTitle: title, sessionId: 's1' });

export const promptLine = (text: string, t: number, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ type: 'user', timestamp: at(t), cwd: '/work/app', gitBranch: 'main', origin: { kind: 'human' }, message: { role: 'user', content: text }, ...extra });

export const toolLine = (id: string, name: string, input: Record<string, unknown>, t: number) =>
  JSON.stringify({
    type: 'assistant',
    timestamp: at(t),
    message: {
      id: `msg_${++seq}`,
      model: 'model-x',
      role: 'assistant',
      content: [{ type: 'tool_use', id, name, input }],
      stop_reason: 'tool_use',
      usage: { input_tokens: 10, cache_read_input_tokens: 1000, cache_creation_input_tokens: 5, output_tokens: 50 },
    },
  });

export const resultLine = (id: string, t: number, error = false, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ type: 'user', timestamp: at(t), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error: error, content: 'ok' }] }, ...extra });

export const textLine = (text: string, t: number, stop = 'end_turn') =>
  JSON.stringify({
    type: 'assistant',
    timestamp: at(t),
    message: { id: `msg_${++seq}`, model: 'model-x', role: 'assistant', content: [{ type: 'text', text }], stop_reason: stop, usage: { input_tokens: 1, output_tokens: 7 } },
  });

/** A background task reporting back, as the agent CLI queues it into the conversation. */
export const noticeLine = (task: string, t: number, status?: string, toolUseId?: string) => {
  const tags = [`<task-id>${task}</task-id>`, toolUseId && `<tool-use-id>${toolUseId}</tool-use-id>`, status && `<status>${status}</status>`, '<summary>Background command finished</summary>'].filter(Boolean);
  const content = ['<task-notification>', ...tags, '</task-notification>'].join('\n');
  return JSON.stringify({ type: 'user', timestamp: at(t), origin: { kind: 'task-notification' }, message: { role: 'user', content } });
};
