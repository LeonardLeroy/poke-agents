/** Installs and removes our hook entries in the settings file of the agent CLI. Free of `vscode` for the tests. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { addHooks, HOOK_SCRIPT, hasOurHooks, hookCommand, inWsl, removeHooks, wslPath } from '../core/hooks.ts';

/** Settings files bigger than this are not touched. */
const MAX_SETTINGS_BYTES = 1024 * 1024;

/** The CLI settings file of each transcript root laid out as `<dot folder>/projects`. */
export const settingsFiles = (roots: string[]): string[] =>
  [...new Set(roots.filter((r) => path.basename(r) === 'projects').map((r) => path.join(path.dirname(r), 'settings.json')))];

/** Where the script lives and the spool it writes, under the extension's own storage. */
export const hookPaths = (storage: string) => ({ script: path.join(storage, 'hooks', HOOK_SCRIPT), spool: path.join(storage, 'hooks', 'spool') });

/** The script and spool paths as the CLI that reads this settings file sees them: Linux paths for a WSL distro. */
export function cliPaths(file: string, storage: string): { script: string; spool: string } | undefined {
  const { script, spool } = hookPaths(storage);
  if (!inWsl(file)) return { script, spool };
  const s = wslPath(script);
  const d = wslPath(spool);
  return s && d ? { script: s, spool: d } : undefined;
}

/** The parsed settings, `{}` when the file does not exist yet; throws on a file we must not rewrite. */
export async function readSettings(file: string): Promise<{ settings: unknown; exists: boolean }> {
  let text: string;
  try {
    if ((await fs.stat(file)).size > MAX_SETTINGS_BYTES) throw new Error(`${file} is too big to edit safely.`);
    text = await fs.readFile(file, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { settings: {}, exists: false };
    throw e;
  }
  try {
    return { settings: JSON.parse(text), exists: true };
  } catch {
    throw new Error(`${file} is not valid JSON; it was left as it is.`);
  }
}

/** True when the file holds hook entries of ours; false for a missing or unreadable file. */
export const hasHooksIn = (file: string): Promise<boolean> => readSettings(file).then(({ settings }) => hasOurHooks(settings)).catch(() => false);

/** Copies the file next to itself as `settings.json.bak-<time>` and returns the copy's path. */
async function backup(file: string): Promise<string> {
  const copy = `${file}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  await fs.copyFile(file, copy, fs.constants.COPYFILE_EXCL);
  return copy;
}

/** Writes through a temporary file renamed over the target, so the CLI never reads half a file. */
async function writeAtomic(file: string, value: unknown): Promise<void> {
  const tmp = `${file}.tmp-${process.pid}`;
  const mode = await fs.stat(file).then((s) => s.mode & 0o777, () => 0o600);
  try {
    await fs.writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, { mode, flag: 'wx' });
    await fs.rename(tmp, file);
  } catch (e) {
    await fs.unlink(tmp).catch(() => undefined);
    throw e;
  }
}

/**
 * Adds our hook entries to the settings file. The settings are checked first, then the bundled script is copied
 * to the storage folder (so an update of the extension does not move it), the file backed up and rewritten.
 * Returns the backup's path, none when the file did not exist.
 */
export async function installHooks(file: string, bundledScript: string, storage: string): Promise<string | undefined> {
  const { settings, exists } = await readSettings(file);
  const { script } = hookPaths(storage);
  const seen = cliPaths(file, storage);
  if (!seen) throw new Error(`the storage path ${storage} cannot be reached from the WSL distro of ${file}.`);
  const command = hookCommand(seen.script, seen.spool);
  if (!command) throw new Error(`the storage path ${storage} has characters a hook command cannot quote safely.`);
  const next = addHooks(settings, command);
  await fs.mkdir(path.dirname(script), { recursive: true });
  await fs.copyFile(bundledScript, script);
  const copy = exists ? await backup(file) : undefined;
  await writeAtomic(file, next);
  return copy;
}

/** Removes our hook entries from the settings file. Returns the backup's path, none when there was nothing to remove. */
export async function uninstallHooks(file: string): Promise<string | undefined> {
  const { settings, exists } = await readSettings(file);
  if (!exists || !hasOurHooks(settings)) return undefined;
  const next = removeHooks(settings);
  const copy = await backup(file);
  await writeAtomic(file, next);
  return copy;
}
