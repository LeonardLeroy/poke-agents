import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { HOOK_EVENTS, HOOK_SCRIPT } from '../src/core/hooks.ts';
import { cliPaths, hasHooksIn, hookPaths, installHooks, settingsFiles, uninstallHooks } from '../src/host/hooks.ts';
import { projectKey, SessionWatcher } from '../src/host/watcher.ts';
import { promptLine, toolLine } from './fixtures.ts';

/** A fake dot folder of the agent CLI and a fake extension storage, both in a temp directory. */
async function sandbox() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'poke-agents-'));
  const dot = path.join(home, '.agentcli');
  const storage = path.join(home, 'storage');
  const bundled = path.join(home, 'bundled-hook.cjs');
  await fs.mkdir(path.join(dot, 'projects'), { recursive: true });
  await fs.writeFile(bundled, '// hook\n');
  return { home, dot, storage, bundled, file: path.join(dot, 'settings.json') };
}

const backups = async (dot: string) => (await fs.readdir(dot)).filter((f) => f.startsWith('settings.json.bak-'));

test('settings files sit next to the projects folders only', () => {
  assert.deepEqual(settingsFiles([path.join('/h', '.a', 'projects'), path.join('/h', 'custom'), path.join('/h', '.a', 'projects')]), [path.join('/h', '.a', 'settings.json')]);
});

test('a WSL settings file gets the Linux paths of the script and spool', () => {
  const wsl = String.raw`\\wsl$\Ubuntu\home\me\.agentcli\settings.json`;
  assert.deepEqual(cliPaths(wsl, String.raw`C:\Users\me\store`), { script: `/mnt/c/Users/me/store/hooks/${HOOK_SCRIPT}`, spool: '/mnt/c/Users/me/store/hooks/spool' });
  assert.equal(cliPaths(wsl, '/home/me/store'), undefined, 'a storage WSL cannot reach');
  assert.deepEqual(cliPaths('/h/.agentcli/settings.json', '/s'), hookPaths('/s'));
});

test('install backs up, copies the script, keeps other keys; remove restores them', async () => {
  const { dot, storage, bundled, file } = await sandbox();
  const original = { model: 'model-x', hooks: { Stop: [{ matcher: '', hooks: [{ type: 'command', command: 'beep' }] }] } };
  await fs.writeFile(file, JSON.stringify(original));

  const copy = await installHooks(file, bundled, storage);
  assert.ok(copy && JSON.parse(await fs.readFile(copy, 'utf8')).model === 'model-x');
  assert.equal(await fs.readFile(hookPaths(storage).script, 'utf8'), '// hook\n');
  const installed = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.equal(installed.model, 'model-x');
  assert.equal(installed.hooks.Stop.length, 2);
  for (const e of HOOK_EVENTS) assert.ok(JSON.stringify(installed.hooks[e]).includes(HOOK_SCRIPT), e);
  assert.ok(await hasHooksIn(file));
  assert.ok(!(await fs.readdir(dot)).some((f) => f.includes('.tmp-')), 'no temporary file left');

  assert.ok(await uninstallHooks(file));
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), original);
  assert.equal(await uninstallHooks(file), undefined, 'nothing left to remove');
  assert.equal((await backups(dot)).length >= 1, true);
});

test('a missing settings file is created without a backup', async () => {
  const { dot, storage, bundled, file } = await sandbox();
  assert.equal(await installHooks(file, bundled, storage), undefined);
  assert.ok(await hasHooksIn(file));
  assert.deepEqual(await backups(dot), []);
  await uninstallHooks(file);
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), {});
});

test('invalid or oddly shaped settings are refused and left untouched', async () => {
  const { dot, storage, bundled, file } = await sandbox();
  for (const text of ['{ "model": "x", // comment\n}', '{"hooks": []}', '[]']) {
    await fs.writeFile(file, text);
    await assert.rejects(installHooks(file, bundled, storage));
    assert.equal(await fs.readFile(file, 'utf8'), text);
  }
  assert.deepEqual(await backups(dot), []);
  assert.equal(await hasHooksIn(file), false);
});

test('the watcher merges spooled hook events and drops old spool files', async () => {
  const { home, storage } = await sandbox();
  const project = path.join(home, '.agentcli', 'projects', projectKey('/work/app'));
  await fs.mkdir(project, { recursive: true });
  const now = Date.now();
  await fs.writeFile(path.join(project, 's1.jsonl'), [promptLine('go', now - 5000), toolLine('b1', 'Bash', { command: 'make' }, now - 4000)].join('\n') + '\n');
  const { spool } = hookPaths(storage);
  await fs.mkdir(spool, { recursive: true });
  const lines = [
    JSON.stringify({ event: 'Notification', session: 's1', t: now - 3000, message: 'The agent needs your permission to use Bash' }),
    'not json',
    JSON.stringify({ event: 'Unknown', session: 's1', t: now }),
  ];
  await fs.writeFile(path.join(spool, 's1.jsonl'), lines.join('\n') + '\n');
  const old = path.join(spool, 'old.jsonl');
  await fs.writeFile(old, '');
  const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60_000);
  await fs.utimes(old, twoDaysAgo, twoDaysAgo);

  const watcher = new SessionWatcher(() => ({ roots: [path.join(home, '.agentcli', 'projects')], activeMs: 60_000, scope: 'all', workspaceFolders: [], spool }), () => {});
  await watcher.scan(now);
  await watcher.poll();
  const a = watcher.store.snapshot(now).find((x) => x.id === 's1');
  assert.equal(a?.activity, 'waiting');
  assert.equal(a?.maybeWaiting, false);
  await assert.rejects(fs.stat(old));

  await fs.appendFile(path.join(spool, 's1.jsonl'), JSON.stringify({ event: 'Stop', session: 's1', t: now - 1000 }) + '\n');
  await watcher.poll();
  assert.equal(watcher.store.snapshot(now).find((x) => x.id === 's1')?.activity, 'idle');
});
