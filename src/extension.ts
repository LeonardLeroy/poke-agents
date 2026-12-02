import { watch } from 'node:fs';
import path from 'node:path';
import * as vscode from 'vscode';
import { SpriteCache } from './host/sprites.ts';
import { LabViewProvider } from './host/view.ts';
import { SessionWatcher, type WatchOptions } from './host/watcher.ts';
import { type Dex, recordSeen, type Sighting } from './core/pokedex.ts';
import type { SpeciesMode } from './core/species.ts';
import { type AgentView, cleanOverride, NICKNAME_MAX, type Override, type SpawnEffect, type ViewConfig, type ViewMessage } from './shared/protocol.ts';

const OVERRIDES = 'overrides';
/** Oldest overrides are dropped past this many agents. */
const MAX_OVERRIDES = 500;
const DEX = 'dex';
/** Agent and species pairs already counted in the Pokédex. */
const DEX_COUNTED = 'dexCounted';

function watchOptions(): WatchOptions {
  const config = vscode.workspace.getConfiguration('pokemonAgents');
  return {
    roots: config.get<string[]>('sessionRoots', []),
    activeMs: Math.max(1, config.get<number>('activeMinutes', 20)) * 60_000,
    scope: config.get<'workspace' | 'all'>('scope', 'workspace'),
    workspaceFolders: (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath),
  };
}

function viewConfig(overrides: Record<string, Override>): ViewConfig {
  const config = vscode.workspace.getConfiguration('pokemonAgents');
  const names = config.get<'auto' | 'english' | 'french'>('speciesNames', 'auto');
  const byType = config.get<Record<string, unknown>>('speciesByAgentType', {});
  const gens = config.get<unknown>('generations', []);
  const types = config.get<unknown>('types', []);
  return {
    spawnEffect: config.get<SpawnEffect>('spawnEffect', 'split'),
    speciesMode: config.get<SpeciesMode>('speciesMode', 'family'),
    shinyRate: Math.max(0, Math.round(config.get<number>('shinyRate', 32))),
    typeSpecies: Object.fromEntries(
      Object.entries(byType)
        .filter(([, v]) => typeof v === 'string' || typeof v === 'number')
        .map(([k, v]) => [k, String(v)]),
    ),
    generations: Array.isArray(gens) ? gens.filter((g): g is number => Number.isInteger(g)) : [],
    types: Array.isArray(types) ? types.filter((t): t is string => typeof t === 'string').map((t) => t.toLowerCase()) : [],
    names: config.get<boolean>('showNames', true),
    bubbles: config.get<boolean>('showBubbles', true),
    links: config.get<boolean>('showTeamLinks', true),
    reducedMotion: config.get<boolean>('reducedMotion', false),
    timeOfDay: config.get<'clock' | 'day' | 'night'>('timeOfDay', 'clock'),
    language: names === 'french' || (names === 'auto' && vscode.env.language.startsWith('fr')) ? 'fr' : 'en',
    evolution: config.get<boolean>('evolution', true),
    overrides,
  };
}

/** Run from the repository with `--extensionDevelopmentPath`: reloads the window when `npm run watch` writes a new build. */
function reloadOnBuild(extensionUri: vscode.Uri): vscode.Disposable {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watcher = watch(vscode.Uri.joinPath(extensionUri, 'dist').fsPath, (_event, file) => {
    if (!/^(extension\.cjs|webview\.(js|css))$/.test(String(file))) return;
    // a build writes several files: reload once the last one is there
    clearTimeout(timer);
    timer = setTimeout(() => void vscode.commands.executeCommand('workbench.action.reloadWindow'), 500);
  });
  return { dispose: () => (clearTimeout(timer), watcher.close()) };
}

export function activate(context: vscode.ExtensionContext): void {
  if (context.extensionMode === vscode.ExtensionMode.Development) context.subscriptions.push(reloadOnBuild(context.extensionUri));
  const sprites =new SpriteCache(path.join(context.globalStorageUri.fsPath, 'sprites'));
  const overrides = () => context.globalState.get<Record<string, Override>>(OVERRIDES, {});
  const postConfig = () => view.post({ type: 'config', config: viewConfig(overrides()) });

  /** Replaces one agent's override; re-inserting keeps the most recent last so the cap drops old ones. */
  const saveOverride = async (id: string, override: unknown) => {
    const all = { ...overrides() };
    delete all[id];
    const clean = cleanOverride(override);
    if (clean) all[id] = clean;
    const keys = Object.keys(all);
    for (const key of keys.slice(0, Math.max(0, keys.length - MAX_OVERRIDES))) delete all[key];
    await context.globalState.update(OVERRIDES, all);
    postConfig();
  };

  const dex = () => context.globalState.get<Dex>(DEX, {});
  const postDex = () => view.post({ type: 'dex', dex: dex() });
  const see = async (sighting: Sighting) => {
    const next = recordSeen(dex(), context.globalState.get<string[]>(DEX_COUNTED, []), sighting, Date.now());
    if (!next) return;
    await Promise.all([context.globalState.update(DEX, next.dex), context.globalState.update(DEX_COUNTED, next.counted)]);
    postDex();
  };

  const rename = async (id: string, title: string) => {
    const current = overrides()[id];
    const nickname = await vscode.window.showInputBox({
      title: 'Pokémon nickname',
      prompt: `Nickname for "${title}". Leave empty to remove it.`,
      value: current?.nickname ?? '',
      validateInput: (v) => (v.trim().length > NICKNAME_MAX ? `Up to ${NICKNAME_MAX} characters.` : undefined),
    });
    // read again: the species or shiny state may have changed while the box was open
    if (nickname !== undefined) await saveOverride(id, { ...overrides()[id], nickname });
  };

  let agents: AgentView[] = [];
  let sent = '';
  const publish = (force = false) => {
    const json = JSON.stringify(agents);
    if (!force && json === sent) return;
    sent = json;
    view.post({ type: 'agents', agents, now: Date.now() });
  };

  const sendSprite = (key: string) =>
    sprites.ensure(key).then(
      (info) => {
        const base = view.webview?.asWebviewUri(vscode.Uri.file(sprites.folder(key))).toString();
        view.post({ type: 'sprite', key, base, info });
      },
      (e: unknown) => view.post({ type: 'sprite', key, error: e instanceof Error ? e.message : String(e) }),
    );

  const onMessage = (m: ViewMessage) => {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'ready') {
      postConfig();
      publish(true);
      postDex();
    } else if (m.type === 'sprite' && typeof m.key === 'string') void sendSprite(m.key);
    else if (m.type === 'seen') void see(m);
    else if (m.type === 'override' && typeof m.id === 'string') void saveOverride(m.id, m.override);
    else if (m.type === 'rename' && typeof m.id === 'string') void rename(m.id, String(m.title ?? ''));
    else if (m.type === 'open' && typeof m.path === 'string' && path.isAbsolute(m.path)) {
      const file = m.path;
      vscode.window.showTextDocument(vscode.Uri.file(file), { preview: true }).then(undefined, () => {
        void vscode.window.showWarningMessage(`Pokémon Agents: cannot open ${path.basename(file)}.`);
      });
    }
  };

  const view = new LabViewProvider(context.extensionUri, onMessage, () => [vscode.Uri.file(sprites.dir)]);
  const watcher = new SessionWatcher(watchOptions, (next) => {
    agents = next;
    publish();
  });
  watcher.start();

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(LabViewProvider.id, view, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('pokemonAgents.show', () =>
      vscode.commands.executeCommand(`${LabViewProvider.id}.focus`),
    ),
    vscode.commands.registerCommand('pokemonAgents.clearSpriteCache', async () => {
      await sprites.clear();
      void vscode.window.showInformationMessage('Pokémon sprite cache cleared. Sprites will download again when needed.');
    }),
    vscode.commands.registerCommand('pokemonAgents.resetCustomizations', async () => {
      const answer = await vscode.window.showWarningMessage(
        'Reset every Pokémon choice, shiny toggle and nickname you made for your agents?',
        { modal: true },
        'Reset',
      );
      if (answer !== 'Reset') return;
      await context.globalState.update(OVERRIDES, undefined);
      postConfig();
    }),
    vscode.commands.registerCommand('pokemonAgents.resetPokedex', async () => {
      const answer = await vscode.window.showWarningMessage('Forget every Pokémon your agents met in the lab?', { modal: true }, 'Reset');
      if (answer !== 'Reset') return;
      await Promise.all([context.globalState.update(DEX, undefined), context.globalState.update(DEX_COUNTED, undefined)]);
      postDex();
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration('pokemonAgents')) return;
      watcher.refresh();
      postConfig();
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => watcher.refresh()),
    { dispose: () => watcher.dispose() },
  );
}

export function deactivate(): void {}
