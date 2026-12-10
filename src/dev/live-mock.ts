/**
 * Browser harness of the live view (dev/live.html): plays a scripted session as transcript lines,
 * through the same parser as the extension. `?loop=0` plays it once, `?speed=2` twice as fast.
 */
import { parseAnimData, pickWanted, SPRITE_SOURCE } from '../core/animdata.ts';
import { applyLive, type LiveItem, liveUpdates } from '../core/live.ts';
import type { LiveAgent, LiveHostMessage, LiveViewMessage } from '../shared/protocol.ts';

declare global {
  interface Window {
    mockLive?: { postMessage(message: LiveViewMessage): void };
  }
}

const params = new URLSearchParams(location.search);
const speed = Number(params.get('speed')) || 1;
const send = (data: LiveHostMessage) => window.dispatchEvent(new MessageEvent('message', { data }));

async function sprite(key: string): Promise<void> {
  try {
    const res = await fetch(`${SPRITE_SOURCE}${key}/AnimData.xml`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    send({ type: 'sprite', key, base: SPRITE_SOURCE + key, info: pickWanted(parseAnimData(await res.text())) });
  } catch (e) {
    send({ type: 'sprite', key, error: String(e) });
  }
}

let n = 0;
const at = () => new Date().toISOString();
const use = (name: string, input: Record<string, unknown>) => ({ id: `toolu_${++n}`, line: JSON.stringify({ type: 'assistant', timestamp: at(), message: { id: `msg_${n}`, role: 'assistant', content: [{ type: 'tool_use', id: `toolu_${n}`, name, input }] } }) });
const result = (id: string, content: string, toolUseResult?: Record<string, unknown>, error = false) =>
  JSON.stringify({ type: 'user', timestamp: at(), toolUseResult, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, is_error: error }] } });
const say = (text: string) => JSON.stringify({ type: 'assistant', timestamp: at(), uuid: `say_${++n}`, message: { id: `msg_${n}`, role: 'assistant', content: [{ type: 'text', text }] } });
const prompt = (text: string) => JSON.stringify({ type: 'user', timestamp: at(), uuid: `prompt_${++n}`, origin: { kind: 'human' }, message: { role: 'user', content: text } });

const SOURCE = `import { readFile } from 'node:fs/promises';
import type { Session } from './types.ts';

/** Loads a session from disk; returns undefined when the file is missing. */
export async function loadSession(path: string): Promise<Session | undefined> {
  try {
    const text = await readFile(path, 'utf8');
    return JSON.parse(text) as Session;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw e;
  }
}

export const MAX_AGE = 30 * 60_000; // half an hour
`;
const numbered = (text: string, from = 1) =>
  text
    .split('\n')
    .map((l, i) => `${String(i + from).padStart(6)}\t${l}`)
    .join('\n');

/** The script: what the agent does, and how long each step lasts in ms. */
function* script(): Generator<{ lines: string[]; wait: number }> {
  yield { lines: [prompt('The session loader crashes when the file is gone. Can you fix it and add a test?')], wait: 1200 };
  yield { lines: [say("I'll look at how sessions are loaded first.")], wait: 900 };

  const todo = use('TodoWrite', { todos: [{ content: 'Read the session loader', status: 'in_progress' }, { content: 'Fix the missing file case', status: 'pending' }, { content: 'Add a test', status: 'pending' }] });
  yield { lines: [todo.line, result(todo.id, 'Todos have been modified successfully.')], wait: 1400 };

  const grep = use('Grep', { pattern: 'loadSession', path: 'src', output_mode: 'content' });
  yield { lines: [grep.line], wait: 600 };
  yield { lines: [result(grep.id, 'src/session.ts:5:export async function loadSession(path: string): Promise<Session | undefined> {\nsrc/cli.ts:18:  const session = await loadSession(file);\ntest/session.test.ts:9:  const s = await loadSession(fixture);')], wait: 1600 };

  const read = use('Read', { file_path: '/work/app/src/session.ts', offset: 1, limit: 17 });
  yield { lines: [read.line], wait: 500 };
  yield { lines: [result(read.id, numbered(SOURCE), { type: 'text' })], wait: 2600 };

  const search = use('WebSearch', { query: 'node fs readFile ENOENT error code handling' });
  yield { lines: [search.line], wait: 1800 };
  const links = [
    { title: 'File system | Node.js v24 Documentation', url: 'https://nodejs.org/api/fs.html#fspromisesreadfilepath-options' },
    { title: 'Common system errors | Node.js Documentation', url: 'https://nodejs.org/api/errors.html#common-system-errors' },
    { title: 'How to check if a file exists in Node.js', url: 'https://stackoverflow.com/questions/17699599/node-js-check-if-file-exists' },
    { title: 'Error handling with fs/promises', url: 'https://dev.to/example/error-handling-with-fs-promises' },
  ];
  yield {
    lines: [result(search.id, `Web search results for query: "node fs readFile ENOENT error code handling"\n\nLinks: ${JSON.stringify(links)}\n\n**ENOENT** means the file does not exist. Catch the error and check \`code === 'ENOENT'\`.`)],
    wait: 2400,
  };

  const fetch = use('WebFetch', { url: 'https://nodejs.org/api/errors.html#common-system-errors', prompt: 'What is ENOENT and when is it raised?' });
  yield { lines: [fetch.line], wait: 1700 };
  yield {
    lines: [result(fetch.id, '', { result: '## ENOENT (No such file or directory)\n\nCommonly raised by `fs` operations to indicate that a component of the specified pathname does not exist.\n\n- No entity (file or directory) could be found by the given path.\n- Check `err.code === \'ENOENT\'` to tell it apart from other errors.', code: 200, url: 'https://nodejs.org/api/errors.html' })],
    wait: 2200,
  };

  yield { lines: [say('The loader already handles **ENOENT**, but `cli.ts` does not check for `undefined`. I will make the age check safe too.')], wait: 1400 };

  const edit = use('Edit', { file_path: '/work/app/src/session.ts', old_string: '    const text = await readFile(path, \'utf8\');\n    return JSON.parse(text) as Session;', new_string: "    const text = await readFile(path, 'utf8');\n    const session = JSON.parse(text) as Session;\n    return Date.now() - session.savedAt > MAX_AGE ? undefined : session;" });
  yield { lines: [edit.line], wait: 1800 };
  yield {
    lines: [
      result(edit.id, 'The file /work/app/src/session.ts has been updated successfully.', {
        structuredPatch: [
          {
            oldStart: 5,
            oldLines: 6,
            newStart: 5,
            newLines: 7,
            lines: [
              ' export async function loadSession(path: string): Promise<Session | undefined> {',
              '   try {',
              "     const text = await readFile(path, 'utf8');",
              '-    return JSON.parse(text) as Session;',
              '+    const session = JSON.parse(text) as Session;',
              '+    return Date.now() - session.savedAt > MAX_AGE ? undefined : session;',
              '   } catch (e) {',
            ],
          },
        ],
      }),
    ],
    wait: 2400,
  };

  const write = use('Write', {
    file_path: '/work/app/test/session.test.ts',
    content: "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { loadSession } from '../src/session.ts';\n\ntest('a missing session file gives undefined', async () => {\n  assert.equal(await loadSession('/nope/session.json'), undefined);\n});\n\ntest('an old session is dropped', async () => {\n  const file = await saved({ savedAt: 0 });\n  assert.equal(await loadSession(file), undefined);\n});\n",
  });
  yield { lines: [write.line], wait: 900 };
  yield { lines: [result(write.id, 'File created successfully at: /work/app/test/session.test.ts', { type: 'create' })], wait: 2000 };

  const bash = use('Bash', { command: 'npm test -- test/session.test.ts', description: 'Run the session tests' });
  yield { lines: [bash.line], wait: 3800 };
  yield {
    lines: [
      result(bash.id, '', {
        stdout: '\x1b[32m✔\x1b[39m a missing session file gives undefined \x1b[90m(1.2ms)\x1b[39m\n\x1b[31m✖\x1b[39m an old session is dropped \x1b[90m(0.8ms)\x1b[39m\n  ReferenceError: saved is not defined\n      at TestContext.<anonymous> (test/session.test.ts:10:16)\n\n\x1b[34mℹ\x1b[39m tests 2\n\x1b[34mℹ\x1b[39m pass 1\n\x1b[34mℹ\x1b[39m fail 1',
        stderr: '',
      }, true),
    ],
    wait: 2200,
  };

  yield { lines: [say('One test uses a helper that does not exist yet. I will let a sub-agent write the fixtures while I fix the CLI.')], wait: 1200 };
  const agent = use('Agent', { description: 'Write session fixtures', subagent_type: 'general-purpose', prompt: 'Add a `saved(session)` helper in test/fixtures.ts that writes a session JSON to a temp file and returns its path.' });
  yield { lines: [agent.line], wait: 3000 };
  yield { lines: [result(agent.id, 'Added `saved()` to test/fixtures.ts: it writes the session to a temp folder and returns the file path. Both tests pass now.')], wait: 1600 };

  const bg = use('Bash', { command: 'npm run watch', description: 'Rebuild on change', run_in_background: true });
  yield { lines: [bg.line], wait: 700 };
  yield { lines: [result(bg.id, 'Command running in background with ID: b1', { backgroundTaskId: 'b1' })], wait: 1500 };

  const mcp = use('mcp__github__create_issue', { owner: 'me', repo: 'app', title: 'Session loader: document MAX_AGE' });
  yield { lines: [mcp.line], wait: 1200 };
  yield { lines: [result(mcp.id, '{"number": 42, "url": "https://github.com/me/app/issues/42"}')], wait: 1500 };

  yield { lines: [say('Done: a missing or expired session now gives `undefined`, the CLI checks it, and both tests pass.')], wait: 4000 };
}

let items: LiveItem[] = [];
const agent: LiveAgent = { id: 'mock', name: params.get('name') ?? 'Eevee', key: params.get('key') ?? '0133', level: Number(params.get('level')) || 42, activity: 'thinking', maybeWaiting: false };

async function play(): Promise<void> {
  do {
    items = [];
    send({ type: 'items', items, reset: true });
    for (const step of script()) {
      for (const line of step.lines) {
        const changed: LiveItem[] = [];
        for (const u of liveUpdates(line)) {
          items = applyLive(items, u);
          const id = u.op === 'add' ? u.item.id : u.id;
          const item = items.find((i) => i.id === id);
          if (item) changed.push(item);
        }
        if (changed.length) send({ type: 'items', items: changed });
      }
      const running = items.findLast((i) => i.state === 'running');
      send({ type: 'agent', agent: { ...agent, activity: running ? (running.kind === 'shell' ? 'running' : running.kind === 'edit' || running.kind === 'write' ? 'writing' : running.kind === 'read' ? 'reading' : 'searching') : 'thinking', tool: running?.tool, detail: running?.title.split(/[\\/]/).pop() } });
      await new Promise((r) => setTimeout(r, step.wait / speed));
    }
  } while (params.get('loop') !== '0');
}

// the lab window tells when the watched Pokémon changes
new BroadcastChannel('poke-live').onmessage = (e: MessageEvent<{ name: string; key?: string; level?: number }>) => {
  Object.assign(agent, { name: e.data.name, key: e.data.key, level: e.data.level });
  send({ type: 'agent', agent });
};

window.mockLive = {
  postMessage(m) {
    if (m.type === 'ready') {
      send({ type: 'agent', agent });
      void play();
    } else if (m.type === 'sprite') void sprite(m.key);
    else console.info('live view asks', m);
  },
};
