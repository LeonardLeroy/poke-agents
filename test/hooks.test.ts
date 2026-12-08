import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { addHooks, HOOK_EVENTS, HOOK_SCRIPT, hasOurHooks, hookCommand, inWsl, isPermissionPrompt, parseHookLine, removeHooks, wslPath } from '../src/core/hooks.ts';

const CMD = hookCommand(`/store/${HOOK_SCRIPT}`, '/store/spool')!;

const theirs = {
  model: 'model-x',
  permissions: { allow: ['Bash(ls)'] },
  hooks: {
    Stop: [{ matcher: '', hooks: [{ type: 'command', command: 'notify-send done' }] }],
    PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'audit.sh' }] }],
  },
};

test('the command quotes both paths with forward slashes and refuses risky characters', () => {
  assert.equal(hookCommand('C:\\a b\\h.cjs', 'C:\\s'), 'node "C:/a b/h.cjs" "C:/s"');
  assert.equal(hookCommand('/a/"x"/h.cjs', '/s'), undefined);
  assert.equal(hookCommand('/a/h.cjs', '/$HOME/s'), undefined);
  assert.equal(hookCommand('/a/h.cjs', '/s`id`'), undefined);
});

test('install keeps every other key and hook and adds one entry per event', () => {
  const out = addHooks(theirs, CMD) as typeof theirs & { hooks: Record<string, { hooks: { command: string }[] }[]> };
  assert.equal(out.model, 'model-x');
  assert.deepEqual(out.permissions, theirs.permissions);
  assert.deepEqual(out.hooks.PreToolUse, theirs.hooks.PreToolUse);
  assert.equal(out.hooks.Stop!.length, 2);
  assert.equal(out.hooks.Stop![0]!.hooks[0]!.command, 'notify-send done');
  for (const e of HOOK_EVENTS) assert.equal(out.hooks[e]!.at(-1)!.hooks[0]!.command, CMD, e);
  assert.ok(hasOurHooks(out));
  assert.ok(!hasOurHooks(theirs));
  assert.deepEqual(theirs.hooks.Stop.length, 1, 'input left untouched');
});

test('install is idempotent and replaces an older command of ours', () => {
  const once = addHooks(theirs, CMD);
  assert.deepEqual(addHooks(once, CMD), once);
  const moved = addHooks(once, hookCommand(`/new/${HOOK_SCRIPT}`, '/new/spool')!);
  assert.equal(JSON.stringify(moved).split(HOOK_SCRIPT).length - 1, HOOK_EVENTS.length);
});

test('remove after install gives back the original', () => {
  assert.deepEqual(removeHooks(addHooks(theirs, CMD)), theirs);
  assert.deepEqual(removeHooks(addHooks({}, CMD)), {});
  assert.deepEqual(removeHooks(addHooks({ theme: 'dark' }, CMD)), { theme: 'dark' });
  assert.deepEqual(removeHooks(theirs), theirs);
});

test('remove keeps hooks sharing a group with ours', () => {
  const mixed = { hooks: { Stop: [{ matcher: '', hooks: [{ type: 'command', command: 'x' }, { type: 'command', command: CMD }] }] } };
  assert.deepEqual(removeHooks(mixed), { hooks: { Stop: [{ matcher: '', hooks: [{ type: 'command', command: 'x' }] }] } });
});

test('malformed settings are refused', () => {
  for (const bad of [[], 'x', null, { hooks: [] }, { hooks: 'x' }, { hooks: { Stop: {} } }]) {
    assert.throws(() => addHooks(bad, CMD), Error, JSON.stringify(bad));
    assert.throws(() => removeHooks(bad), Error, JSON.stringify(bad));
  }
  // odd groups we do not own are kept as they are
  const odd = { hooks: { Stop: ['weird', { hooks: 'nope' }] } };
  assert.deepEqual(removeHooks(addHooks(odd, CMD)), odd);
});

test('spool lines are parsed defensively', () => {
  const ok = { event: 'Notification', session: 's1', t: 5, message: 'The agent needs your permission to use Bash', kind: 'permission_prompt', extra: 1 };
  assert.deepEqual(parseHookLine(JSON.stringify(ok)), { event: 'Notification', session: 's1', t: 5, message: ok.message, kind: 'permission_prompt' });
  assert.equal(parseHookLine('{'), undefined);
  assert.equal(parseHookLine(JSON.stringify({ ...ok, event: 'PreCompact' })), undefined);
  assert.equal(parseHookLine(JSON.stringify({ ...ok, session: 3 })), undefined);
  assert.equal(parseHookLine(JSON.stringify({ ...ok, t: 'now' })), undefined);
  assert.equal(parseHookLine(JSON.stringify({ ...ok, message: 'x'.repeat(5000) })), undefined);
  assert.equal(parseHookLine(JSON.stringify({ ...ok, agent: 7 }))?.agent, undefined);
});

test('permission prompts are told apart from idle reminders', () => {
  const n = (message: string, kind?: string) => ({ event: 'Notification' as const, session: 's', t: 0, message, kind });
  assert.ok(isPermissionPrompt(n('needs your permission to use Bash')));
  assert.ok(isPermissionPrompt(n('anything', 'permission_prompt')));
  assert.ok(!isPermissionPrompt(n('waiting for your input')));
  assert.ok(!isPermissionPrompt(n('needs your permission', 'idle_prompt')));
  assert.ok(!isPermissionPrompt({ event: 'Stop', session: 's', t: 0 }));
});

test('the hook script appends a trimmed line per event, stays silent and always exits 0', () => {
  const spool = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'poke-agents-')), 'spool');
  const script = fileURLToPath(new URL('../src/hook.ts', import.meta.url));
  const run = (input: string, args = [spool]) => spawnSync(process.execPath, [script, ...args], { input, encoding: 'utf8', timeout: 10_000 });
  const event = { session_id: '../s/1', transcript_path: '/t/s.jsonl', cwd: '/w', hook_event_name: 'Notification', message: 'needs your permission to use Bash', tool_input: { secret: 'x' } };
  for (const input of [JSON.stringify(event), '{broken', '{}', JSON.stringify({ ...event, hook_event_name: 'PreCompact' }), 'x'.repeat(70 * 1024)]) {
    const r = run(input);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  }
  assert.equal(run(JSON.stringify(event), []).status, 0, 'no spool argument');
  run(JSON.stringify({ session_id: '../s/1', hook_event_name: 'SubagentStop', agent_transcript_path: '/t/s/subagents/agent-abc.jsonl' }));
  assert.deepEqual(fs.readdirSync(spool), ['___s_1.jsonl']);
  const lines = fs.readFileSync(path.join(spool, '___s_1.jsonl'), 'utf8').trim().split('\n');
  assert.ok(!lines.some((l) => l.includes('secret')));
  assert.deepEqual(
    lines.map(parseHookLine).map((e) => [e?.event, e?.session, e?.message, e?.agent]),
    [
      ['Notification', '../s/1', event.message, undefined],
      ['SubagentStop', '../s/1', undefined, 'abc'],
    ],
  );
});

test('WSL settings files are told apart and drive paths moved under /mnt', () => {
  assert.ok(inWsl(String.raw`\\wsl$\Ubuntu\home\me\.agentcli\settings.json`));
  assert.ok(inWsl('//wsl.localhost/Ubuntu-24.04/home/me/.agentcli/settings.json'));
  assert.ok(!inWsl(String.raw`C:\Users\me\.agentcli\settings.json`));
  assert.ok(!inWsl(String.raw`\\server\share\settings.json`));
  assert.equal(wslPath(String.raw`C:\Users\me\store\hooks\h.cjs`), '/mnt/c/Users/me/store/hooks/h.cjs');
  assert.equal(wslPath('D:/data/spool'), '/mnt/d/data/spool');
  assert.equal(wslPath('/home/me/store'), undefined);
});
