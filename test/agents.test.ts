import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AgentStore, DEAD_MS, LINGER_MS, SLEEP_MS, SLOW_WAIT_MS, TASK_LINGER_MS, tree, WAIT_MS } from '../src/core/agents.ts';
import type { AgentView } from '../src/shared/protocol.ts';
import { parseLine } from '../src/core/transcript.ts';
import { noticeLine, promptLine, resultLine, textLine, titleLine, toolLine } from './fixtures.ts';

const T = 1_700_000_000_000;

function setup() {
  const store = new AgentStore();
  const id = store.ensureSession('s1', T);
  const feed = (agentId: string, ...lines: string[]) => store.apply(agentId, lines.flatMap(parseLine));
  const get = (agentId: string, now: number) => store.snapshot(now).find((a) => a.id === agentId);
  return { store, id, feed, get };
}

test('orchestrator activity follows its tool calls', () => {
  const { id, feed, get } = setup();
  feed(id, titleLine('Refactor lab'), promptLine('please refactor', T));
  assert.equal(get(id, T + 10)?.activity, 'thinking');
  assert.equal(get(id, T + 10)?.title, 'Refactor lab');
  assert.equal(get(id, T + 10)?.task, 'please refactor');

  feed(id, toolLine('r1', 'Read', { file_path: '/w/a.ts' }, T + 100));
  let a = get(id, T + 200)!;
  assert.equal(a.activity, 'reading');
  assert.equal(a.detail, 'a.ts');
  assert.equal(a.model, 'model-x');

  feed(id, resultLine('r1', T + 300), toolLine('e1', 'Edit', { file_path: '/w/a.ts' }, T + 400));
  a = get(id, T + 500)!;
  assert.equal(a.activity, 'writing');
  assert.deepEqual(a.files.map((f) => [f.path, f.write]), [['/w/a.ts', true]]);
  assert.equal(a.history[0]?.ms, 200);

  assert.equal(get(id, T + 400 + WAIT_MS + 1)?.maybeWaiting, true, 'long pending edit looks like a permission prompt');

  feed(id, resultLine('e1', T + 600, true), textLine('All done', T + 700));
  a = get(id, T + 800)!;
  assert.equal(a.activity, 'idle');
  assert.equal(a.errorCount, 1);
  assert.equal(a.lastErrorAt, T + 600);
  assert.equal(get(id, T + 700 + SLEEP_MS + 1)?.activity, 'sleeping');
});

test('a long command run is not taken for a permission prompt at once', () => {
  const { id, feed, get } = setup();
  feed(id, promptLine('go', T), toolLine('b1', 'Bash', { command: 'npm test' }, T + 10));
  assert.equal(get(id, T + 10 + WAIT_MS + 1)?.maybeWaiting, false, 'commands routinely run long');
  assert.equal(get(id, T + 10 + SLOW_WAIT_MS + 1)?.maybeWaiting, true);
  feed(id, resultLine('b1', T + 20), toolLine('b2', 'Bash', { command: 'watch ci', timeout: 600_000 }, T + 30));
  assert.equal(get(id, T + 30 + SLOW_WAIT_MS * 5)?.maybeWaiting, false, 'an explicit timeout is a deliberate long run');
  feed(id, resultLine('b2', T + 40), toolLine('g1', 'Grep', { pattern: 'x' }, T + 50));
  assert.equal(get(id, T + 50 + SLOW_WAIT_MS * 5)?.maybeWaiting, false, 'read only tools never ask');
});

test('the session permission mode rules the guess out', () => {
  const { store, id, feed, get } = setup();
  feed(id, promptLine('go', T, { permissionMode: 'acceptEdits' }), toolLine('e1', 'Edit', { file_path: '/w/a.ts' }, T + 10));
  assert.equal(get(id, T + 10 + WAIT_MS * 10)?.maybeWaiting, false, 'edits are approved in this mode');
  feed(id, resultLine('e1', T + 20), toolLine('b1', 'Bash', { command: 'make' }, T + 30));
  assert.equal(get(id, T + 30 + SLOW_WAIT_MS + 1)?.maybeWaiting, true, 'commands may still ask');
  feed(id, resultLine('b1', T + 40), promptLine('more', T + 50, { permissionMode: 'bypassPermissions' }), toolLine('e2', 'Edit', { file_path: '/w/b.ts' }, T + 60));
  const sub = store.ensureSubagent('s1', 'f1', {}, T + 70);
  feed(sub, toolLine('w1', 'Write', { file_path: '/w/c.ts' }, T + 80));
  assert.equal(get(id, T + 60 + SLOW_WAIT_MS * 5)?.maybeWaiting, false, 'this mode never asks');
  assert.equal(get(sub, T + 80 + SLOW_WAIT_MS * 5)?.maybeWaiting, false, 'sub-agents follow the session mode');
});

test('usage is counted once per assistant message', () => {
  const { id, feed, get } = setup();
  const line = toolLine('b1', 'Bash', { command: 'ls' }, T);
  feed(id, line, line);
  assert.deepEqual(get(id, T)?.tokens, { output: 50, context: 1015 });
});

test('planning tools fill the task list', () => {
  const { id, feed, get } = setup();
  feed(id, toolLine('p1', 'TodoWrite', { todos: [{ content: 'Parse', status: 'completed' }, { content: 'Render', status: 'in_progress' }, { content: 'Ship', status: 'weird' }] }, T));
  assert.deepEqual(get(id, T)?.todos, [
    { text: 'Parse', status: 'completed' },
    { text: 'Render', status: 'in_progress' },
    { text: 'Ship', status: 'pending' },
  ]);
});

test('experience comes from tools, finished todos and finished sub-agents, and never drops', () => {
  const { id, feed, get } = setup();
  const todos = (...status: string[]) => ({ todos: status.map((s, i) => ({ content: `T${i}`, status: s })) });
  feed(id, toolLine('p1', 'TodoWrite', todos('completed', 'in_progress'), T));
  assert.equal(get(id, T)?.xp, 1 + 5);
  feed(id, toolLine('p2', 'TodoWrite', todos('completed', 'completed'), T + 10));
  assert.equal(get(id, T + 10)?.xp, 2 + 10);
  feed(id, toolLine('p3', 'TodoWrite', todos('pending'), T + 20));
  assert.equal(get(id, T + 20)?.xp, 3 + 10, 'a new list takes nothing back');
  feed(id, toolLine('a1', 'Agent', { description: 'Explore', prompt: 'Look' }, T + 30), resultLine('a1', T + 40));
  assert.equal(get(id, T + 40)?.xp, 4 + 10 + 10);
  assert.equal(get(id, T + 40)?.level, 7);
  assert.equal(get(id, T + 40 + LINGER_MS + 1)?.xp, 24, 'the sub-agent left the lab, its experience stays');
  assert.equal(get('s1/a1', T + 40)?.xp, 0);
});

test('sub-agents are spawned by the orchestrator, work, and finish', () => {
  const { store, id, feed, get } = setup();
  feed(id, toolLine('spawn1', 'Agent', { description: 'Explore repo', subagent_type: 'Explore', prompt: 'Find the parser' }, T));
  assert.equal(get(id, T)?.activity, 'delegating');
  const subId = 's1/spawn1';
  let sub = get(subId, T)!;
  assert.equal(sub.parentId, id);
  assert.equal(sub.depth, 1);
  assert.equal(sub.agentType, 'Explore');
  assert.equal(sub.task, 'Find the parser');

  // the transcript file of the sub-agent shows up and is linked through toolUseId
  assert.equal(store.ensureSubagent('s1', 'abc', { toolUseId: 'spawn1', agentType: 'Explore', spawnDepth: 1 }, T), subId);
  feed(subId, toolLine('g1', 'Grep', { pattern: 'parse' }, T + 50));
  sub = get(subId, T + 60)!;
  assert.equal(sub.activity, 'searching');
  assert.equal(sub.detail, 'parse');

  feed(id, resultLine('spawn1', T + 1000));
  assert.equal(get(subId, T + 1001)?.activity, 'done');
  assert.equal(get(id, T + 1001)?.activity, 'thinking');
  assert.equal(get(subId, T + 1000 + LINGER_MS + 1), undefined, 'finished sub-agents disappear after the recall');
});

test('sub-agent file seen before the spawning call, nested spawns, background agents', () => {
  const { store, id, feed, get } = setup();
  const subId = store.ensureSubagent('s1', 'f1', { toolUseId: 'sp1', description: 'Plan', agentType: 'Plan' }, T);
  feed(id, toolLine('sp1', 'Agent', { description: 'Plan work', prompt: 'Plan it', run_in_background: true }, T));
  assert.equal(get(subId, T)?.task, 'Plan it');
  assert.equal(get(subId, T)?.agentType, 'Plan');

  feed(subId, toolLine('sp2', 'Task', { description: 'Deep dive', subagent_type: 'Explore' }, T + 10));
  const nested = get('s1/sp2', T + 10)!;
  assert.equal(nested.parentId, subId);
  assert.equal(nested.depth, 2);

  feed(id, resultLine('sp1', T + 20));
  assert.notEqual(get(subId, T + 30)?.activity, 'done', 'a background agent keeps working after its launch result');
  store.ensureSubagent('s1', 'f1', { toolUseId: 'sp1', finished: true }, T + 40);
  assert.equal(get(subId, T + 41)?.activity, 'done');
});

test('agents launched in the background without the input flag wait for their meta to finish', () => {
  const { store, id, feed, get } = setup();
  feed(id, toolLine('sp3', 'Agent', { description: 'Review code', prompt: 'Review it' }, T));
  feed(id, resultLine('sp3', T + 5, false, { toolUseResult: { isAsync: true, status: 'async_launched', agentId: 'f3' } }));
  assert.notEqual(get('s1/sp3', T + 30)?.activity, 'done', 'the launch confirmation is not the end');
  store.ensureSubagent('s1', 'f3', { toolUseId: 'sp3', finished: true }, T + 60);
  assert.equal(get('s1/sp3', T + 61)?.activity, 'done');
});

test('interruptions end the turn', () => {
  const { id, feed, get } = setup();
  feed(id, toolLine('b1', 'Bash', { command: 'sleep 100' }, T), promptLine('[Request interrupted by user]', T + 5));
  assert.equal(get(id, T + 6)?.activity, 'idle');
});

test('background tasks run, get checked, stop or report back, then leave', () => {
  const { id, feed, get } = setup();
  const launched = (task: string) => ({ toolUseResult: { stdout: '', backgroundTaskId: task } });
  feed(id, promptLine('watch and test', T));
  feed(id, toolLine('w1', 'Bash', { command: 'npm run watch', description: 'Rebuild on change', run_in_background: true }, T + 10));
  assert.equal(get(id, T + 11)?.bgAt, T + 10, 'starting a background command counts as a visit');
  feed(id, resultLine('w1', T + 20, false, launched('bgw')));
  // a command moved to the background after its timeout, with no flag in its input
  feed(id, toolLine('s1', 'Bash', { command: 'npm run serve\n--port 3000' }, T + 30), resultLine('s1', T + 40, false, launched('bgs')));
  feed(id, toolLine('m1', 'Monitor', { command: 'tail -f log', description: 'Build errors' }, T + 50));
  feed(id, resultLine('m1', T + 60, false, { toolUseResult: { taskId: 'mon', timeoutMs: 1000 } }));
  let a = get(id, T + 70)!;
  assert.deepEqual(a.tasks.map((t) => [t.id, t.label, t.kind, t.startedAt, t.endedAt]), [
    ['bgw', 'Rebuild on change', 'shell', T + 20, undefined],
    ['bgs', 'npm run serve', 'shell', T + 40, undefined],
    ['mon', 'Build errors', 'monitor', T + 60, undefined],
  ]);
  assert.equal(a.bgAt, T + 60);

  // reading the output of a task is a visit too; a monitor event changes nothing
  feed(id, toolLine('o1', 'ReadTaskOutput', { task_id: 'bgw' }, T + 100), resultLine('o1', T + 110), noticeLine('mon', T + 120));
  a = get(id, T + 130)!;
  assert.equal(a.bgAt, T + 100);
  assert.ok(a.tasks.every((t) => t.endedAt === undefined));

  // a stop that fails stops nothing; one that works ends the task
  feed(id, toolLine('k1', 'StopTask', { task_id: 'bgs' }, T + 200), resultLine('k1', T + 210, true));
  assert.equal(get(id, T + 220)!.tasks[1]!.endedAt, undefined);
  feed(id, toolLine('k2', 'StopTask', { shell_id: 'bgs' }, T + 300), resultLine('k2', T + 310));
  feed(id, noticeLine('bgw', T + 400, 'failed'), noticeLine('mon', T + 500, 'completed'), noticeLine('unknown', T + 500, 'completed'));
  a = get(id, T + 600)!;
  assert.deepEqual(a.tasks.map((t) => [t.id, t.endedAt, t.failed ?? false]), [['bgw', T + 400, true], ['bgs', T + 310, false], ['mon', T + 500, false]]);
  assert.notEqual(a.task, undefined);
  assert.equal(a.task, 'watch and test', 'notifications do not replace the task');

  assert.deepEqual(get(id, T + 410 + TASK_LINGER_MS)!.tasks.map((t) => t.id), ['mon'], 'ended tasks leave after a while');
  assert.deepEqual(get(id, T + 600 + TASK_LINGER_MS)!.tasks, []);
});

test('background agents are not background tasks', () => {
  const { id, feed, get } = setup();
  feed(id, toolLine('sp', 'Agent', { description: 'Plan', prompt: 'Plan', run_in_background: true }, T));
  feed(id, resultLine('sp', T + 5, false, { toolUseResult: { isAsync: true, status: 'async_launched', agentId: 'f', backgroundTaskId: 'x' } }));
  const a = get(id, T + 10)!;
  assert.deepEqual(a.tasks, []);
  assert.equal(a.bgAt, undefined);
});

test('tool calls are counted by tool and busy time by activity, idle time left out', () => {
  const { store, id, feed, get } = setup();
  feed(id, promptLine('go', T), toolLine('r1', 'Read', { file_path: '/w/a.ts' }, T + 1000), resultLine('r1', T + 3000));
  feed(id, toolLine('r2', 'Read', { file_path: '/w/b.ts' }, T + 4000), resultLine('r2', T + 5000), textLine('done', T + 6000));
  feed(id, promptLine('again', T + SLEEP_MS), toolLine('t1', 'Agent', { description: 'helper' }, T + SLEEP_MS + 500), resultLine('t1', T + SLEEP_MS + 1500));
  const a = get(id, T + SLEEP_MS + 2000)!;
  assert.deepEqual(a.toolsUsed, { Read: 2, Agent: 1 });
  assert.deepEqual(a.activityMs, { thinking: 3500, reading: 3000, delegating: 1000 });
  // a finished sub-agent leaves the lab but stays in the statistics
  const later = T + SLEEP_MS + 1500 + LINGER_MS + 1;
  assert.equal(store.snapshot(later).length, 1);
  assert.equal(store.all(later).length, 2);
});

test('tree nests sub-agents under their parent, oldest first, orphans as roots', () => {
  const view = (id: string, startedAt: number, parentId?: string) => ({ id, startedAt, parentId }) as AgentView;
  const rows = tree([view('kid', T + 10, 'main'), view('other', T + 5), view('main', T), view('lost', T + 1, 'gone')]);
  assert.deepEqual(rows.map((r) => [r.agent.id, r.level]), [['main', 0], ['kid', 1], ['lost', 0], ['other', 0]]);
});

const derivedLine = (session: string, ...from: string[]) =>
  JSON.stringify({ type: 'derived-from', v: 1, sessionId: session, sessions: [...from.flatMap((id) => [{ id, via: 'compact' }, { id, via: 'fork' }]), { id: from[0], via: 'launch', started: session }] });

test('a resumed session takes over the session it continues', () => {
  for (const order of ['old file first', 'new file first'] as const) {
    const store = new AgentStore();
    const feed = (agentId: string, ...lines: string[]) => store.apply(agentId, lines.flatMap(parseLine));
    const loadOld = () => feed(store.ensureSession('old', T), titleLine('Lab work'), promptLine('first prompt', T));
    if (order === 'old file first') loadOld();
    const resumed = store.ensureSession('new', T + 1000);
    feed(resumed, titleLine('Lab work'), derivedLine('new', 'older', 'old'), promptLine('go on', T + 2000), toolLine('r1', 'Read', { file_path: '/w/a.ts' }, T + 2100));
    if (order === 'new file first') loadOld();

    const team = store.snapshot(T + 2200);
    assert.deepEqual(team.map((a) => a.id), ['old'], `${order}: one Pokémon, the original one`);
    assert.equal(team[0]!.activity, 'reading', order);
    assert.equal(team[0]!.task, 'go on', order);
    assert.equal(store.ensureSession('new', T + 3000), 'old', `${order}: later scans land on the original`);
    assert.equal(store.resolve('new'), 'old');

    const kid = store.ensureSubagent('new', 'a1', { agentType: 'Explore', description: 'Look around' }, T + 2300);
    assert.equal(store.snapshot(T + 2400).find((a) => a.id === kid)?.parentId, 'old', `${order}: sub-agents join the original`);
  }
});

test('a background sub-agent of a resumed session is one Pokémon, and leaves when its notice reports the end', () => {
  const store = new AgentStore();
  const feed = (agentId: string, ...lines: string[]) => store.apply(agentId, lines.flatMap(parseLine));
  feed(store.ensureSession('old', T), promptLine('first prompt', T));
  const resumed = store.ensureSession('new', T + 1000);
  const launch = { toolUseResult: { status: 'async_launched', taskId: 'ag1' } };
  feed(resumed, derivedLine('new', 'old'), promptLine('translate', T + 2000),
    toolLine('sp1', 'Agent', { description: 'Translate', subagent_type: 'general-purpose', run_in_background: 'true', prompt: 'go' }, T + 2100),
    resultLine('sp1', T + 2110, false, launch));
  // the watcher finds the sub-agent file under the session's own id
  const kid = store.ensureSubagent('new', 'ag1', { toolUseId: 'sp1', agentType: 'general-purpose' }, T + 2200);
  feed(kid, promptLine('go', T + 2200), toolLine('w1', 'Write', { file_path: '/w/README.de.md' }, T + 2300), resultLine('w1', T + 2400));
  const subs = (now: number) => store.snapshot(now).filter((a) => a.kind === 'subagent');
  assert.deepEqual(subs(T + 2500).map((a) => [a.id, a.toolCount]), [['old/sp1', 1]], 'one Pokémon, with the work of its file');
  feed(resumed, noticeLine('ag1', T + 3000, 'completed', 'sp1'));
  assert.deepEqual(subs(T + 3000 + LINGER_MS + 1), [], 'its notice ends it');
});

test('a resumed session keeps its own Pokémon while the session it continues is not in the lab', () => {
  const store = new AgentStore();
  const id = store.ensureSession('new', T);
  store.apply(id, [derivedLine('new', 'gone')].flatMap(parseLine));
  store.apply(id, [promptLine('go on', T + 10)].flatMap(parseLine));
  assert.deepEqual(store.snapshot(T + 20).map((a) => a.id), ['new']);
  assert.equal(store.resolve('new'), 'new');
});

test('tasks left running in the transcript a resumed session continues are over', () => {
  const launched = (task: string) => ({ toolUseResult: { stdout: '', backgroundTaskId: task } });
  for (const order of ['old file first', 'new file first'] as const) {
    const store = new AgentStore();
    const feed = (agentId: string, ...lines: string[]) => store.apply(agentId, lines.flatMap(parseLine));
    const loadOld = () =>
      feed(store.ensureSession('old', T + 30), promptLine('watch', T), toolLine('w1', 'Bash', { command: 'npm run watch', run_in_background: true }, T + 10), resultLine('w1', T + 20, false, launched('gone')));
    if (order === 'old file first') loadOld();
    const resumed = store.ensureSession('new', T + 3000);
    feed(resumed, derivedLine('new', 'old'), promptLine('go on', T + 2000), toolLine('s1', 'Bash', { command: 'npm run serve', run_in_background: true }, T + 2100), resultLine('s1', T + 2110, false, launched('live')));
    if (order === 'new file first') loadOld();

    const tasks = store.snapshot(T + 2200)[0]!.tasks;
    assert.deepEqual(tasks.map((t) => [t.id, t.endedAt !== undefined]).sort(), [['gone', true], ['live', false]], order);
  }
});

test('sessions only a program drives stay out of the lab, unless asked for', () => {
  const store = new AgentStore();
  const feed = (id: string, ...lines: string[]) => store.apply(id, lines.flatMap(parseLine));
  const ids = (now: number) => store.snapshot(now).map((a) => a.id).sort();
  for (const s of ['observer', 'old', 'person', 'resumed', 'plain']) store.ensureSession(s, T);
  feed('observer', titleLine('tool observer'), promptLine('<observed_from_primary_session>Read</observed_from_primary_session>', T + 1, { turnOrigin: 'sdk', entrypoint: 'sdk-ts' }), textLine('ok', T + 2));
  feed('old', promptLine('summarize', T + 1, { entrypoint: 'sdk-cli' }));
  feed('person', promptLine('fix the bug', T + 1, { turnOrigin: 'human', entrypoint: 'desktop' }));
  // a person talking to it once makes it theirs, whatever came before or after
  feed('resumed', promptLine('run', T + 1, { turnOrigin: 'sdk' }), promptLine('now this', T + 2, { turnOrigin: 'human' }), promptLine('go on', T + 3, { turnOrigin: 'sdk' }));
  feed('plain', promptLine('hello', T + 1));
  assert.deepEqual(ids(T + 10), ['person', 'plain', 'resumed']);
  store.showPrograms = true;
  assert.deepEqual(ids(T + 10), ['observer', 'old', 'person', 'plain', 'resumed']);
});

test('a long think stays thinking until the turn ends', () => {
  const { id, feed, get } = setup();
  feed(id, promptLine('plan the release', T));
  assert.equal(get(id, T + 10 * 60_000)?.activity, 'thinking', 'ten minutes without a line is still a think');
  feed(id, textLine('done', T + 11 * 60_000));
  assert.equal(get(id, T + 11 * 60_000 + 1000)?.activity, 'idle');
  assert.equal(get(id, T + 11 * 60_000 + SLEEP_MS + 1)?.activity, 'sleeping');
});

test('a turn silent for hours is taken for a killed agent: asleep, no longer at work', () => {
  const { store, id, feed, get } = setup();
  feed(id, promptLine('build it', T), toolLine('b1', 'Bash', { command: 'npm test' }, T + 10));
  assert.ok(store.busy('s1', T + DEAD_MS), 'still at work right up to the limit');
  assert.equal(get(id, T + DEAD_MS + 11)?.activity, 'sleeping');
  assert.equal(store.busy('s1', T + DEAD_MS + 11), false);
  feed(id, resultLine('b1', T + DEAD_MS + 20));
  assert.equal(get(id, T + DEAD_MS + 30)?.activity, 'thinking', 'a new line wakes it');
});

test('a sub-agent its parent still waits for is never recalled for its silence', () => {
  const { store, id, feed, get } = setup();
  feed(id, promptLine('review it all', T), toolLine('sp1', 'Agent', { description: 'Review', subagent_type: 'Explore', prompt: 'go' }, T + 10));
  const sub = store.ensureSubagent('s1', 'f1', { toolUseId: 'sp1', agentType: 'Explore' }, T + 20);
  feed(sub, promptLine('go', T + 20));
  assert.equal(get(sub, T + 2 * 3600_000)?.activity, 'thinking', 'two hours of silence, still at work');
  assert.ok(store.busy('s1', T + 2 * 3600_000));
  feed(id, resultLine('sp1', T + 2 * 3600_000 + 10), textLine('done', T + 2 * 3600_000 + 20));
  assert.notEqual(get(sub, T + 2 * 3600_000 + 30)?.doneAt, undefined, 'the answer of the Agent call ends it');
  assert.equal(store.busy('s1', T + 2 * 3600_000 + 30), false);
});
