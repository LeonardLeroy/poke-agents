// Runs test/e2e/suite.ts inside a real VS Code with the extension, on fake transcripts in a temp folder.
// Profile, extensions and workspace are temp folders too, so nothing of the user setup is read or written.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTests } from '@vscode/test-electron';
import * as esbuild from 'esbuild';

const root = fileURLToPath(new URL('../..', import.meta.url));
// the extension host runs plain JavaScript: bundle the suite like the extension
const suite = path.join(root, 'dist', 'e2e', 'suite.cjs');
await esbuild.build({ absWorkingDir: root, entryPoints: ['test/e2e/suite.ts'], outfile: suite, bundle: true, platform: 'node', format: 'cjs', target: 'es2022', external: ['vscode'] });

const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'poke-agents-e2e-'));
const [transcripts, workspace, userData, extensions] = ['transcripts', 'workspace', 'user-data', 'extensions'].map((d) => path.join(temp, d)) as [string, string, string, string];
for (const dir of [transcripts, workspace, path.join(userData, 'User'), extensions]) await fs.mkdir(dir, { recursive: true });
await fs.writeFile(
  path.join(userData, 'User', 'settings.json'),
  JSON.stringify({
    'pokeAgents.sessionRoots': [transcripts],
    'pokeAgents.scope': 'all',
    'pokeAgents.notifyWaiting': false,
    'workbench.startupEditor': 'none',
    'update.mode': 'none',
    'telemetry.telemetryLevel': 'off',
  }),
);

try {
  await runTests({
    extensionDevelopmentPath: root,
    extensionTestsPath: suite,
    extensionTestsEnv: { POKE_AGENTS_E2E_ROOT: transcripts },
    launchArgs: [workspace, `--user-data-dir=${userData}`, `--extensions-dir=${extensions}`, '--disable-extensions', '--disable-workspace-trust', '--skip-welcome', '--skip-release-notes'],
  });
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await fs.rm(temp, { recursive: true, force: true }).catch(() => undefined);
}
