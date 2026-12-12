// Runs in the extension host of the VS Code started by run.ts: writes transcripts, opens the lab and
// checks the agents the host posts to the webview.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as vscode from 'vscode';
import type { TestApi } from '../../src/extension.ts';
import { promptLine, resultLine, toolLine } from '../fixtures.ts';

const SESSION = 'e2e-session';

/** Retries a check until it passes; past the timeout its last failure is thrown. */
async function eventually(check: () => void, ms = 60_000): Promise<void> {
  const end = Date.now() + ms;
  for (;;) {
    try {
      return check();
    } catch (e) {
      if (Date.now() > end) throw e;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}

export async function run(): Promise<void> {
  const root = process.env.POKE_AGENTS_E2E_ROOT;
  assert.ok(root, 'POKE_AGENTS_E2E_ROOT is set');
  const project = path.join(root, 'work-app');
  const subagents = path.join(project, SESSION, 'subagents');
  const sub = path.join(subagents, 'agent-a1.jsonl');
  const now = Date.now();
  await fs.mkdir(subagents, { recursive: true });
  await fs.writeFile(
    path.join(project, `${SESSION}.jsonl`),
    [promptLine('build it', now - 1000), toolLine('sp1', 'Agent', { description: 'Explore', subagent_type: 'Explore', prompt: 'look' }, now - 500)].join('\n') + '\n',
  );
  await fs.writeFile(path.join(subagents, 'agent-a1.meta.json'), JSON.stringify({ agentType: 'Explore', toolUseId: 'sp1', spawnDepth: 1 }));
  await fs.writeFile(sub, toolLine('g1', 'Glob', { pattern: '**/*.ts' }, now - 100) + '\n');

  const extension = vscode.extensions.getExtension<TestApi | undefined>('leonardleroy.poke-agents');
  assert.ok(extension, 'the extension is installed');
  const api = await extension.activate();
  assert.ok(api, 'activate returns the test API in test mode');

  await vscode.commands.executeCommand('pokeAgents.show');
  const agents = () =>
    (api.posted() ?? [])
      .filter((a) => a.sessionId === SESSION)
      .map((a) => [a.id, a.kind, a.parentId, a.activity])
      .sort();

  await eventually(() =>
    assert.deepEqual(agents(), [
      [SESSION, 'orchestrator', undefined, 'delegating'],
      [`${SESSION}/sp1`, 'subagent', SESSION, 'searching'],
    ]),
  );

  await fs.appendFile(sub, [resultLine('g1', Date.now()), toolLine('r1', 'Read', { file_path: path.join(root, 'a.ts') }, Date.now())].join('\n') + '\n');
  await eventually(() => assert.equal(agents().find(([id]) => id === `${SESSION}/sp1`)?.[3], 'reading'), 30_000);
  console.log('e2e: lab opened, agents posted, transcript update received');

  // the Pokémon of new sessions picked in the ⚙ panel is saved, and random again from its button
  const picked = () => vscode.workspace.getConfiguration('pokeAgents').get('defaultPokemon');
  api.receive({ type: 'setting', key: 'defaultPokemon', value: { species: 25, shiny: true, form: 'x' } });
  await eventually(() => assert.deepEqual(picked(), { species: 25, shiny: true }), 10_000);
  api.receive({ type: 'setting', key: 'defaultPokemon', value: {} });
  await eventually(() => assert.deepEqual(picked(), {}), 10_000);
  console.log('e2e: default Pokémon saved and cleared');

  // the language picked in the ⚙ panel is saved and the lab loads again in it
  // each switch waits for its own reload: two quick switches can merge into one
  for (const [value, lang] of [['korean', 'ko'], ['spanish', 'es'], ['french', 'fr']] as const) {
    const loads = api.readies();
    api.receive({ type: 'setting', key: 'language', value });
    await eventually(() => assert.equal(vscode.workspace.getConfiguration('pokeAgents').get('language'), value), 10_000);
    await eventually(() => assert.match(api.html() ?? '', new RegExp(`<html lang="${lang}">`)), 10_000);
    await eventually(() => assert.ok(api.readies() > loads, `the lab loads again in ${lang}`), 30_000);
  }
  console.log('e2e: language switched at runtime');

  // the ⧉ button moves the lab to an editor tab, which loads it again, and back to the panel
  const inTab = api.readies();
  api.receive({ type: 'move' });
  await eventually(() => assert.match(api.html() ?? '', /data-where="tab"/), 10_000);
  await eventually(() => assert.ok(api.readies() > inTab, 'the tab loads the lab'), 30_000);
  assert.ok(vscode.window.tabGroups.all.some((g) => g.tabs.some((t) => t.input instanceof vscode.TabInputWebview && t.input.viewType.endsWith('pokeAgents.labTab'))), 'an editor tab shows the lab');
  api.receive({ type: 'move' });
  await eventually(() => assert.match(api.html() ?? '', /data-where="panel"/), 10_000);
  console.log('e2e: lab moved to an editor tab and back');
}
