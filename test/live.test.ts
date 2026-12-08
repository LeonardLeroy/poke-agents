import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyLive, type LiveItem, liveUpdates, MAX_ITEMS } from '../src/core/live.ts';

const T = '2026-01-01T10:00:00.000Z';
const use = (id: string, name: string, input: Record<string, unknown>) =>
  JSON.stringify({ type: 'assistant', timestamp: T, message: { id: `m${id}`, role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } });
const result = (id: string, content: string, toolUseResult?: Record<string, unknown>, error = false) =>
  JSON.stringify({ type: 'user', timestamp: T, toolUseResult, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, is_error: error }] } });

/** Plays transcript lines and returns the items. */
const play = (...lines: string[]): LiveItem[] => lines.flatMap(liveUpdates).reduce(applyLive, [] as LiveItem[]);

test('a read shows the file lines with their numbers, and its range while pending', () => {
  const [pending] = play(use('r', 'Read', { file_path: '/w/a.ts', offset: 10, limit: 5 }));
  assert.equal(pending?.kind, 'read');
  assert.equal(pending?.state, 'running');
  assert.deepEqual(pending?.range, [10, 14]);
  const [item] = play(use('r', 'Read', { file_path: '/w/a.ts' }), result('r', '    10\tconst a = 1;\n    11→const b = 2;'));
  assert.equal(item?.state, 'done');
  assert.deepEqual(item?.lines, [
    { n: 10, text: 'const a = 1;' },
    { n: 11, text: 'const b = 2;' },
  ]);
});

test('an edit shows its patch with old and new line numbers', () => {
  const patch = [{ oldStart: 5, oldLines: 3, newStart: 5, newLines: 4, lines: [' a', '-b', '+c', '+d', ' e'] }];
  const [item] = play(use('e', 'Edit', { file_path: '/w/a.ts', old_string: 'b', new_string: 'c\nd' }), result('e', 'ok', { structuredPatch: patch }));
  assert.deepEqual(item?.lines, [
    { text: '@@ -5,3 +5,4 @@', mark: '@' },
    { n: 5, text: 'a' },
    { n: 6, text: 'b', mark: '-' },
    { n: 6, text: 'c', mark: '+' },
    { n: 7, text: 'd', mark: '+' },
    { n: 8, text: 'e' },
  ]);
});

test('a failed command keeps its output and stderr', () => {
  const [item] = play(use('b', 'Bash', { command: 'npm test', description: 'Run tests' }), result('b', 'Exit code 1', { stdout: 'fail 1', stderr: 'boom' }, true));
  assert.equal(item?.kind, 'shell');
  assert.equal(item?.state, 'error');
  assert.equal(item?.output, 'fail 1');
  assert.equal(item?.stderr, 'boom');
});

test('a background command is marked as such', () => {
  const [item] = play(use('b', 'Bash', { command: 'npm run watch', run_in_background: true }), result('b', 'Command running in background with ID: x', { backgroundTaskId: 'x' }));
  assert.equal(item?.background, true);
  assert.equal(item?.output, '');
});

test('a web search lists its links and keeps the summary', () => {
  const links = [
    { title: 'Docs "fs"', url: 'https://example.com/fs' },
    { title: 'Errors', url: 'https://example.com/errors' },
  ];
  const [item] = play(use('s', 'WebSearch', { query: 'enoent' }), result('s', `Web search results for query: "enoent"\n\nLinks: ${JSON.stringify(links)}\n\nENOENT means missing.`));
  assert.equal(item?.kind, 'search');
  assert.deepEqual(item?.links, links);
  assert.equal(item?.output, 'ENOENT means missing.');
});

test('a fetched page shows the read result', () => {
  const [item] = play(use('f', 'WebFetch', { url: 'https://example.com', prompt: 'what' }), result('f', '', { result: '# Title', code: 200 }));
  assert.equal(item?.kind, 'fetch');
  assert.equal(item?.output, '# Title');
});

test('typed prompts show, injected notices do not', () => {
  const prompt = (content: string, extra = {}) => JSON.stringify({ type: 'user', timestamp: T, uuid: content, message: { role: 'user', content }, ...extra });
  const items = play(prompt('fix the loader'), prompt('<task-notification>done</task-notification>'), prompt('<command-name>/clear</command-name>'), prompt('hi', { isMeta: true }));
  assert.deepEqual(
    items.map((i) => [i.kind, i.output]),
    [['prompt', 'fix the loader']],
  );
});

test('an item added twice stays once, and the oldest drop past the limit', () => {
  const line = use('x', 'Grep', { pattern: 'a' });
  assert.equal(play(line, line).length, 1);
  const many = Array.from({ length: MAX_ITEMS + 5 }, (_, i) => use(`t${i}`, 'Glob', { pattern: `*${i}` }));
  const items = play(...many);
  assert.equal(items.length, MAX_ITEMS);
  assert.equal(items[0]?.id, 't5');
});
