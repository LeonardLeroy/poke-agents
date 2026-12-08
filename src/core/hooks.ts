/**
 * Opt-in lifecycle hooks of the agent CLI: the pure part. Adding and removing our entries in its settings,
 * and reading the lines our hook script appends to the spool folder.
 */

/** File name of the hook script; its presence in a hook command marks the entries we own. */
export const HOOK_SCRIPT = 'poke-agents-hook.cjs';

/**
 * Events we listen to. Tool events are left out on purpose: they fire on every tool call and the CLI waits
 * for them, while the transcript already tells when a tool starts or ends.
 */
export const HOOK_EVENTS = ['Notification', 'Stop', 'SubagentStop', 'UserPromptSubmit', 'SessionEnd'] as const;
export type HookEventName = (typeof HOOK_EVENTS)[number];

/** Seconds the CLI gives our hook before it gives up on it. */
export const HOOK_TIMEOUT = 5;

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

const ours = (h: unknown): boolean => isObject(h) && typeof h.command === 'string' && h.command.includes(HOOK_SCRIPT);

/** The command the CLI runs, or undefined when a path could break out of its quotes. */
export function hookCommand(script: string, spool: string): string | undefined {
  const quote = (p: string) => (/["`$\n\r]/.test(p) ? undefined : `"${p.replace(/\\/g, '/')}"`);
  const s = quote(script);
  const d = quote(spool);
  return s && d ? `node ${s} ${d}` : undefined;
}

/** True for a file inside a WSL distro seen from Windows, like `\\wsl$\Ubuntu\home\me\.agentcli\settings.json`. */
export const inWsl = (file: string): boolean => /^[\\/]{2}wsl(\$|\.localhost)[\\/]/i.test(file);

/**
 * A Windows drive path as seen from inside WSL, under its default `/mnt` mount; undefined for any other path.
 * ponytail: assumes the default automount root, read `/etc/wsl.conf` if someone moves it.
 */
export function wslPath(p: string): string | undefined {
  const m = /^([A-Za-z]):[\\/](.*)$/.exec(p);
  return m ? `/mnt/${m[1]!.toLowerCase()}/${m[2]!.replace(/\\/g, '/')}` : undefined;
}

/** Throws when the settings do not have the shape the CLI documents, so we never rewrite what we do not understand. */
function hooksOf(settings: unknown): Json | undefined {
  if (!isObject(settings)) throw new Error('the settings are not a JSON object');
  if (settings.hooks === undefined) return undefined;
  if (!isObject(settings.hooks)) throw new Error('"hooks" is not an object');
  for (const [event, groups] of Object.entries(settings.hooks)) if (!Array.isArray(groups)) throw new Error(`"hooks.${event}" is not a list`);
  return settings.hooks;
}

/** True when the settings hold at least one of our entries. */
export function hasOurHooks(settings: unknown): boolean {
  const hooks = hooksOf(settings);
  return !!hooks && Object.values(hooks).some((groups) => (groups as unknown[]).some((g) => isObject(g) && Array.isArray(g.hooks) && g.hooks.some(ours)));
}

/** A copy of the settings without our entries; groups and event lists left empty by that are dropped too. */
export function removeHooks(settings: unknown): Json {
  const hooks = hooksOf(settings);
  const out: Json = { ...(settings as Json) };
  if (!hooks) return out;
  const next: Json = {};
  let removed = false;
  for (const [event, groups] of Object.entries(hooks)) {
    const kept: unknown[] = [];
    for (const g of groups as unknown[]) {
      if (!isObject(g) || !Array.isArray(g.hooks) || !g.hooks.some(ours)) {
        kept.push(g);
        continue;
      }
      removed = true;
      const rest = g.hooks.filter((h) => !ours(h));
      if (rest.length) kept.push({ ...g, hooks: rest });
    }
    if (kept.length || !removed) next[event] = kept;
  }
  if (Object.keys(next).length || !removed) out.hooks = next;
  else delete out.hooks;
  return out;
}

/** A copy of the settings with exactly one entry of ours per event; installing twice changes nothing. */
export function addHooks(settings: unknown, command: string): Json {
  const out = removeHooks(settings);
  const hooks: Json = { ...((out.hooks as Json | undefined) ?? {}) };
  for (const event of HOOK_EVENTS) {
    const groups = (hooks[event] as unknown[] | undefined) ?? [];
    hooks[event] = [...groups, { matcher: '', hooks: [{ type: 'command', command, timeout: HOOK_TIMEOUT }] }];
  }
  out.hooks = hooks;
  return out;
}

/** One line of the spool, as the hook script writes it. */
export interface HookEvent {
  event: HookEventName;
  session: string;
  t: number;
  message?: string;
  /** Kind of notification when the CLI gives it, like `permission_prompt`. */
  kind?: string;
  /** Id of the sub-agent, for `SubagentStop`. */
  agent?: string;
}

/** Spool lines longer than this are ignored. */
export const MAX_HOOK_LINE = 4096;

const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v ? v.slice(0, max) : undefined);

/** A spool line, or undefined when it is too long, broken or of an event we do not use. */
export function parseHookLine(line: string): HookEvent | undefined {
  if (line.length > MAX_HOOK_LINE) return undefined;
  let o: unknown;
  try {
    o = JSON.parse(line);
  } catch {
    return undefined;
  }
  if (!isObject(o) || !HOOK_EVENTS.includes(o.event as HookEventName)) return undefined;
  const session = str(o.session, 200);
  if (!session || typeof o.t !== 'number' || !Number.isFinite(o.t)) return undefined;
  const e: HookEvent = { event: o.event as HookEventName, session, t: o.t };
  const message = str(o.message, 300);
  const kind = str(o.kind, 60);
  const agent = str(o.agent, 200);
  if (message) e.message = message;
  if (kind) e.kind = kind;
  if (agent) e.agent = agent;
  return e;
}

/** A notification asking the user to approve something, as opposed to an idle reminder. */
export const isPermissionPrompt = (e: HookEvent): boolean =>
  e.event === 'Notification' && (e.kind === 'permission_prompt' || (!e.kind && /permission|approv/i.test(e.message ?? '')));
