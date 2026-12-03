import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addHooks, HOOK_EVENTS, HOOK_SCRIPT, hasOurHooks, hookCommand, isPermissionPrompt, parseHookLine, removeHooks } from '../src/core/hooks.ts';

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
