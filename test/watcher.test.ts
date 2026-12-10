import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { discoverRoots, projectKey, readNewLines, SessionWatcher } from '../src/host/watcher.ts';
import { inheritedOverride } from '../src/shared/protocol.ts';
import { promptLine, resultLine, textLine, toolLine } from './fixtures.ts';

async function tempHome() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'poke-agents-'));
  const root = path.join(home, '.agentcli', 'projects');
  const project = path.join(root, projectKey('/work/app'));
  await fs.mkdir(project, { recursive: true });
  return { home, root, project };
}

test('roots are discovered in hidden home folders', async () => {
  const { home, root, project } = await tempHome();
  await fs.writeFile(path.join(project, 's1.jsonl'), '');
  await fs.mkdir(path.join(home, '.empty', 'projects', 'x'), { recursive: true });
  assert.deepEqual(await discoverRoots([], home), [root]);
  assert.deepEqual((await discoverRoots(['~/custom'], home))[0], path.join(home, 'custom'));
});

test('tailing keeps partial lines and split UTF-8 for the next read', async () => {
  const { project } = await tempHome();
  const file = path.join(project, 'u.jsonl');
  const line = JSON.stringify({ text: 'Pokémon' });
  const bytes = Buffer.from(line + '\n' + line, 'utf8');
  const cut = bytes.indexOf(Buffer.from('é')) + 1;
  await fs.writeFile(file, bytes.subarray(0, cut));
  const tail = { file, agentId: 'a', sessionId: 's', offset: 0, rest: Buffer.alloc(0) };
  assert.deepEqual(await readNewLines(tail), []);
  await fs.appendFile(file, bytes.subarray(cut));
  assert.deepEqual(await readNewLines(tail), [line]);
  await fs.appendFile(file, '\n');
  assert.deepEqual(await readNewLines(tail), [line]);
});

test('watcher builds the agent tree from sessions and sub-agent folders', async () => {
  const { home, project } = await tempHome();
  const now = Date.now();
  await fs.writeFile(
    path.join(project, 's1.jsonl'),
    [promptLine('build it', now - 1000), toolLine('sp1', 'Agent', { description: 'Explore', subagent_type: 'Explore', prompt: 'look' }, now - 500)].join('\n') + '\n',
  );
  const subDir = path.join(project, 's1', 'subagents');
  await fs.mkdir(subDir, { recursive: true });
  await fs.writeFile(path.join(subDir, 'agent-a1.meta.json'), JSON.stringify({ agentType: 'Explore', toolUseId: 'sp1', spawnDepth: 1 }));
  await fs.writeFile(path.join(subDir, 'agent-a1.jsonl'), toolLine('g1', 'Glob', { pattern: '**/*.ts' }, now - 100) + '\n');
  await fs.writeFile(path.join(home, 'unrelated.jsonl'), '');

  const watcher = new SessionWatcher(() => ({ roots: [path.join(home, '.agentcli', 'projects')], activeMs: 60_000, scope: 'workspace', workspaceFolders: ['/work/app'] }), () => {});
  await watcher.scan(now);
  await watcher.poll();
  const agents = watcher.store.snapshot(now);
  assert.deepEqual(agents.map((a) => [a.id, a.activity, a.parentId]).sort(), [
    ['s1', 'delegating', undefined],
    ['s1/sp1', 'searching', 's1'],
  ]);

  const other = new SessionWatcher(() => ({ roots: [path.join(home, '.agentcli', 'projects')], activeMs: 60_000, scope: 'workspace', workspaceFolders: ['/elsewhere'] }), () => {});
  await other.scan(now);
  assert.deepEqual(other.store.snapshot(now), [], 'workspace scope hides other projects');
});

test('a long transcript seen for the first time counts in full, in one poll', async () => {
  const { home, project } = await tempHome();
  const now = Date.now();
  const lines = [promptLine('ship it', now - 60_000)];
  // about 9 MB, read in several chunks
  for (let i = 0; i < 2000; i++) lines.push(toolLine(`t${i}`, 'Bash', { command: 'x'.repeat(4200) }, now - 50_000 + i), resultLine(`t${i}`, now - 50_000 + i));
  await fs.writeFile(path.join(project, 'long.jsonl'), lines.join('\n') + '\n');

  const watcher = new SessionWatcher(() => ({ roots: [path.join(home, '.agentcli', 'projects')], activeMs: 60_000, scope: 'all', workspaceFolders: [] }), () => {});
  await watcher.scan(now);
  await watcher.poll();
  const [agent] = watcher.store.snapshot(now);
  assert.equal(agent?.task, 'ship it', 'the first prompt is read');
  assert.equal(agent?.toolCount, 2000);
  assert.equal(agent?.level, 64);
});

test('a resumed session keeps the experience of the idle sessions it continues after a reload', async () => {
  const { home, project } = await tempHome();
  const now = Date.now();
  const derived = (session: string, from: string) => JSON.stringify({ type: 'derived-from', v: 1, sessionId: session, sessions: [{ id: from, via: 'compact' }] });
  // finished turns: a session still at work would stay however long it is silent
  const reads = (prefix: string, n: number, t: number) => [
    ...Array.from({ length: n }, (_, i) => [toolLine(`${prefix}${i}`, 'Read', { file_path: '/w/a.ts' }, t + i), resultLine(`${prefix}${i}`, t + i)]).flat(),
    textLine('done', t + n),
  ];
  const old = new Date(now - 3_000_000);
  // first <- second <- third: the two first ones idle for 50 minutes, the third one live
  for (const [id, from, n] of [['first', '', 30], ['second', 'first', 20], ['third', 'second', 5]] as const) {
    const file = path.join(project, `${id}.jsonl`);
    await fs.writeFile(file, [...(from ? [derived(id, from)] : []), promptLine('go', now - 3_100_000), ...reads(id, n, now - 3_050_000)].join('\n') + '\n');
    if (id !== 'third') await fs.utimes(file, old, old);
  }
  const watcher = new SessionWatcher(() => ({ roots: [path.join(home, '.agentcli', 'projects')], activeMs: 60_000, scope: 'workspace', workspaceFolders: ['/work/app'] }), () => {});
  await watcher.scan(now);
  await watcher.poll();
  await watcher.follow(now);
  const agents = watcher.store.all(now);
  assert.deepEqual(agents.map((a) => [a.id, a.xp]), [['first', 55]], 'one agent with the tool calls of the whole chain');
  await watcher.scan(now + 5000);
  await watcher.poll();
  assert.deepEqual(watcher.store.all(now + 5000).map((a) => [a.id, a.xp]), [['first', 55]], 'still loaded on the next scans');

  // the lab choices made under any of its ids follow it, the latest saved first
  assert.deepEqual(watcher.store.formerIds('first').sort(), ['second', 'third']);
  const eevee = { species: 133, stopAt: 21 };
  const chosen = { third: { species: 25 }, other: { species: 1 }, second: eevee };
  assert.deepEqual(inheritedOverride(chosen, 'first', watcher.store.formerIds('first')), eevee);
  assert.equal(inheritedOverride({ ...chosen, first: { species: 4 } }, 'first', ['second', 'third']), undefined, 'its own choice wins');
  assert.equal(inheritedOverride({ other: { species: 1 } }, 'first', ['second']), undefined);

  // quiet past activeMinutes, it leaves the lab; its next message brings the whole chain back
  const later = now + 120_000;
  await watcher.scan(later);
  await watcher.scan(later);
  assert.deepEqual(watcher.store.all(later), [], 'gone while idle');
  const third = path.join(project, 'third.jsonl');
  await fs.appendFile(third, toolLine('back', 'Read', { file_path: '/w/a.ts' }, later) + '\n');
  await fs.utimes(third, new Date(later), new Date(later));
  await watcher.scan(later);
  await watcher.poll();
  await watcher.follow(later);
  assert.deepEqual(watcher.store.all(later).map((a) => [a.id, a.xp]), [['first', 56]], 'back with the experience of the whole chain');
});

test('a session still at work stays in the lab however long it is silent', async () => {
  const { home, project } = await tempHome();
  const now = Date.now();
  const file = path.join(project, 'deep.jsonl');
  await fs.writeFile(file, promptLine('think it through', now - 1000) + '\n');
  const watcher = new SessionWatcher(() => ({ roots: [path.join(home, '.agentcli', 'projects')], activeMs: 60_000, scope: 'workspace', workspaceFolders: ['/work/app'] }), () => {});
  await watcher.scan(now);
  await watcher.poll();
  const later = new Date(now - 3_600_000);
  await fs.utimes(file, later, later);
  await watcher.scan(now + 2 * 3_600_000);
  assert.equal(watcher.store.snapshot(now + 2 * 3_600_000)[0]?.activity, 'thinking', 'two hours into its turn, still there');
  // once its turn ends, the silence takes it away again
  await fs.appendFile(file, textLine('done', now) + '\n');
  await fs.utimes(file, later, later);
  await watcher.poll();
  await watcher.scan(now + 2 * 3_600_000);
  assert.deepEqual(watcher.store.snapshot(now + 2 * 3_600_000).length, 0);
});

test('with activeMinutes at never, a session in the lab stays there', async () => {
  const { home, project } = await tempHome();
  const now = Date.now();
  const file = path.join(project, 'kept.jsonl');
  await fs.writeFile(file, [promptLine('hi', now - 1000), textLine('done', now - 500)].join('\n') + '\n');
  const old = new Date(now - 3_600_000);
  await fs.writeFile(path.join(project, 'old.jsonl'), promptLine('old', now - 3_600_000) + '\n');
  await fs.utimes(path.join(project, 'old.jsonl'), old, old);
  const watcher = new SessionWatcher(() => ({ roots: [path.join(home, '.agentcli', 'projects')], activeMs: 60_000, keep: true, scope: 'workspace', workspaceFolders: ['/work/app'] }), () => {});
  await watcher.scan(now);
  await watcher.poll();
  await fs.utimes(file, old, old);
  await watcher.scan(now + 24 * 3_600_000);
  assert.deepEqual(watcher.store.sessions(), ['kept'], 'idle for a day, still there; the old one never came in');
});
