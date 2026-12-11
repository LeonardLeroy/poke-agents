import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityOf, detailOf, itemOf } from '../src/core/activity.ts';
import { cleanText, parseLine, RELEVANT_LINE } from '../src/core/transcript.ts';
import { noticeLine, promptLine, resultLine, textLine, toolLine } from './fixtures.ts';

test('tool calls, results, usage and turn end are extracted', () => {
  const tool = parseLine(toolLine('t1', 'Read', { file_path: '/a/b/agents.ts' }, 1000));
  assert.deepEqual(tool.find((e) => e.kind === 'tool'), { kind: 'tool', id: 't1', name: 'Read', input: { file_path: '/a/b/agents.ts' }, t: 1000 });
  assert.ok(tool.some((e) => e.kind === 'usage' && e.context === 1015 && e.output === 50 && e.model === 'model-x'));
  assert.ok(!tool.some((e) => e.kind === 'turnEnd'));
  assert.deepEqual(parseLine(resultLine('t1', 2000, true)), [{ kind: 'result', id: 't1', error: true, t: 2000 }]);
  assert.ok(parseLine(textLine('Done.', 3000)).some((e) => e.kind === 'turnEnd'));
});

test('typed prompts are cleaned, injected content is ignored', () => {
  const p = parseLine(promptLine('\n\n<pasted_content id="x">\nfix   the bug\n</pasted_content>', 1));
  assert.ok(p.some((e) => e.kind === 'prompt' && e.text === 'fix the bug'));
  assert.ok(p.some((e) => e.kind === 'context' && e.cwd === '/work/app' && e.branch === 'main'));
  assert.deepEqual(parseLine(promptLine('<command-name>/clear</command-name>', 1, { origin: undefined })).filter((e) => e.kind === 'prompt'), []);
  assert.deepEqual(parseLine(promptLine('hidden', 1, { isMeta: true })), []);
  assert.ok(parseLine(promptLine('[Request interrupted by user]', 5)).some((e) => e.kind === 'interrupt'));
  assert.equal(cleanText('a <system-reminder>secret</system-reminder> b'), 'a b');
});

test('held items follow the file or tool at work', () => {
  const cases: [string, string, string | undefined][] = [
    ['Grep', 'TODO', 'map'],
    ['Glob', '**/*.md', 'map'],
    ['WebSearch', 'pixel art dithering', 'map'],
    ['Read', 'README.md', 'scroll'],
    ['Write', 'notes.txt', 'scroll'],
    ['Edit', 'package.json', 'gear'],
    ['Read', '.eslintrc', 'gear'],
    ['Edit', 'vite.config.ts', 'gear'],
    ['Read', 'ci.yml', 'gear'],
    ['Edit', 'species.test.ts', 'potion'],
    ['Bash', 'npm test', 'potion'],
    ['Bash', 'Run unit tests', 'potion'],
    ['Bash', 'pytest -q', 'potion'],
    ['Edit', 'agents.ts', undefined],
    ['Bash', 'npm run build', undefined],
    ['Read', 'latest.ts', undefined],
  ];
  for (const [tool, detail, item] of cases) assert.equal(itemOf(tool, detail), item, `${tool} ${detail}`);
});

test('titles and garbage lines', () => {
  assert.deepEqual(parseLine('{"type":"custom-title","customTitle":"Lab"}'), [{ kind: 'title', title: 'Lab' }]);
  assert.deepEqual(parseLine('{"type":"agent-name","agentName":"Lab 2"}'), [{ kind: 'title', title: 'Lab 2' }]);
  assert.deepEqual(parseLine('not json'), []);
  assert.deepEqual(parseLine('{"type":"api-request","message":{}}'), []);
});

test('tools map to activities and short details', () => {
  const cases: [string, string][] = [
    ['Read', 'reading'], ['Edit', 'writing'], ['Write', 'writing'], ['Bash', 'running'], ['PowerShell', 'running'],
    ['Grep', 'searching'], ['Glob', 'searching'], ['WebFetch', 'browsing'], ['WebSearch', 'browsing'],
    ['TodoWrite', 'planning'], ['Agent', 'delegating'], ['Task', 'delegating'], ['AskUserQuestion', 'waiting'],
    ['mcp__docs__update_plan', 'planning'], ['mcp__web__navigate', 'browsing'], ['mcp__x__do_magic', 'tooling'],
  ];
  for (const [tool, activity] of cases) assert.equal(activityOf(tool), activity, tool);
  assert.equal(detailOf('Edit', { file_path: 'C:\\repo\\src\\main.ts' }), 'main.ts');
  assert.equal(detailOf('Bash', { command: 'npm test\nnpm run build' }), 'npm test');
  assert.equal(detailOf('Bash', { command: 'npm test', description: 'Run tests' }), 'Run tests');
  assert.equal(detailOf('WebFetch', { url: 'https://example.com/docs/a' }), 'example.com/docs/a');
  assert.equal(detailOf('TodoWrite', { todos: [{ content: 'a', status: 'pending' }] }), '1 tasks');
  assert.equal(detailOf('Agent', { description: 'Map the repo', prompt: 'long' }), 'Map the repo');
});

test('background tasks: launches name their task, notifications report back and are not prompts', () => {
  const shell = parseLine(resultLine('b1', 10, false, { toolUseResult: { stdout: '', backgroundTaskId: 'bg1' } }));
  assert.deepEqual(shell, [{ kind: 'result', id: 'b1', error: false, task: 'bg1', t: 10 }]);
  const monitor = parseLine(resultLine('m1', 11, false, { toolUseResult: { taskId: 'mon1', timeoutMs: 1000 } }));
  assert.deepEqual(monitor, [{ kind: 'result', id: 'm1', error: false, task: 'mon1', t: 11 }]);
  // a background agent launch is not a background task
  const agent = parseLine(resultLine('a1', 12, false, { toolUseResult: { status: 'async_launched', taskId: 'x' } }));
  assert.deepEqual(agent, [{ kind: 'result', id: 'a1', error: false, async: true, t: 12 }]);
  assert.deepEqual(parseLine(noticeLine('bg1', 20, 'completed')), [{ kind: 'notice', task: 'bg1', status: 'completed', t: 20 }]);
  assert.deepEqual(parseLine(noticeLine('mon1', 21)), [{ kind: 'notice', task: 'mon1', t: 21 }]);
  assert.deepEqual(parseLine(noticeLine('ag1', 22, 'completed', 'a1')), [{ kind: 'notice', task: 'ag1', status: 'completed', toolUseId: 'a1', t: 22 }]);
});

test('derived-from names the session continued directly', () => {
  const line = JSON.stringify({
    type: 'derived-from',
    sessionId: 'c',
    sessions: [{ id: 'a', via: 'compact' }, { id: 'b', via: 'compact' }, { id: 'b', via: 'fork' }, { id: 'a', via: 'launch', started: 'c' }, { id: 'b', via: 'launch', started: 'c' }],
  });
  assert.deepEqual(parseLine(line), [{ kind: 'derived', from: 'b' }]);
  assert.ok(RELEVANT_LINE.test(line));
  assert.deepEqual(parseLine(JSON.stringify({ type: 'derived-from', sessionId: 'c', sessions: [{ id: 'c', via: 'compact' }] })), []);
});

test('a task that ends while the agent is busy is read from its queued command', () => {
  const attachment = (prompt: string) => JSON.stringify({ type: 'attachment', timestamp: new Date(30).toISOString(), attachment: { type: 'queued_command', prompt } });
  const line = attachment('<task-notification>\n<task-id>bg2</task-id>\n<status>completed</status>\n</task-notification>');
  assert.ok(RELEVANT_LINE.test(line));
  assert.deepEqual(parseLine(line), [{ kind: 'notice', task: 'bg2', status: 'completed', t: 30 }]);
  assert.deepEqual(parseLine(attachment('a message typed while the agent works')), []);
  assert.deepEqual(parseLine(JSON.stringify({ type: 'attachment', attachment: { type: 'file', prompt: '<task-notification><task-id>x</task-id>' } })), []);
});

test('who sent a turn: a person or a program', () => {
  const origin = (extra: Record<string, unknown>) => parseLine(promptLine('hi', 0, extra)).filter((e) => e.kind === 'origin');
  assert.deepEqual(origin({ turnOrigin: 'human', entrypoint: 'sdk-ts' }), [{ kind: 'origin', human: true }]);
  assert.deepEqual(origin({ turnOrigin: 'sdk', entrypoint: 'desktop' }), [{ kind: 'origin', human: false }]);
  assert.deepEqual(origin({ entrypoint: 'sdk-py' }), [{ kind: 'origin', human: false }], 'versions without turnOrigin');
  assert.deepEqual(origin({ entrypoint: 'cli' }), [{ kind: 'origin', human: true }]);
  assert.deepEqual(origin({ turnOrigin: 'task_notification' }), [], 'a notice says nothing about who drives the session');
  assert.deepEqual(origin({}), []);
});
