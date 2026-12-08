// Bundles the extension host and the agent CLI hook script (Node, CJS), the webview (browser, IIFE + CSS) and the dev mock host.
// --watch rebuilds on change; --serve also serves the browser harness on http://localhost:8777/dev/.
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));

const serve = process.argv.includes('--serve');
const watch = serve || process.argv.includes('--watch');
const common = { absWorkingDir: root, bundle: true, sourcemap: true, target: 'es2022', logLevel: 'info' };

const contexts = await Promise.all([
  esbuild.context({
    ...common,
    entryPoints: { extension: 'src/extension.ts', hook: 'src/hook.ts' },
    outdir: 'dist',
    outExtension: { '.js': '.cjs' },
    platform: 'node',
    format: 'cjs',
    external: ['vscode'],
  }),
  esbuild.context({
    ...common,
    entryPoints: { webview: 'src/webview/main.ts', live: 'src/webview/live.ts', mock: 'src/dev/mock.ts', 'live-mock': 'src/dev/live-mock.ts' },
    outdir: 'dist',
    platform: 'browser',
    format: 'iife',
  }),
]);

if (watch) {
  await Promise.all(contexts.map((c) => c.watch()));
  if (serve) {
    const { port } = await contexts[1].serve({ servedir: root, host: '127.0.0.1', port: 8777 });
    console.log(`Dev harness: http://localhost:${port}/dev/`);
  }
} else {
  await Promise.all(contexts.map((c) => c.rebuild()));
  await Promise.all(contexts.map((c) => c.dispose()));
}
