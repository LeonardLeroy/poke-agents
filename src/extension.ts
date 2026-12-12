import path from 'node:path';
import * as vscode from 'vscode';
import { SpriteCache } from './host/sprites.ts';
import { LabViewProvider } from './host/view.ts';
import { LivePanel } from './host/live.ts';
import pokedex from '../data/pokedex.json';
import spriteRevs from '../data/sprite-revs.json';
import hostFr from '../l10n/bundle.l10n.fr.json';
import hostEs from '../l10n/bundle.l10n.es.json';
import hostKo from '../l10n/bundle.l10n.ko.json';
import { type Lang, langOf } from './core/i18n.ts';
import { Launches } from './core/launch.ts';
import { cliPaths, hasHooksIn, hookPaths, installHooks, settingsFiles, uninstallHooks } from './host/hooks.ts';
import { discoverRoots, SessionWatcher, type WatchOptions } from './host/watcher.ts';
import { HOOK_EVENTS } from './core/hooks.ts';
import { type Biome, cleanBiome, layoutKey } from './core/biome.ts';
import { cleanSeason } from './core/season.ts';
import { cleanLayout, survey } from './core/layout.ts';
import { WaitNotifier } from './core/notify.ts';
import { cleanPokemon, cleanSetting, parseSettingText, SETTINGS, settingText, TOOLS } from './core/settings.ts';
import { sessionStats, statsJson } from './core/stats.ts';
import { eachLimit, formatBytes, spriteKeys } from './core/offline.ts';
import { type Dex, recordSeen, type Sighting } from './core/pokedex.ts';
import type { Species, SpeciesMode } from './core/species.ts';
import { type AgentView, cleanOverride, inheritedOverride, NICKNAME_MAX, type Override, type SpawnEffect, type ViewConfig, type ViewMessage } from './shared/protocol.ts';

const OVERRIDES = 'overrides';
/** Oldest overrides are dropped past this many agents. */
const MAX_OVERRIDES = 500;
const DEX = 'dex';
/** Agent and species pairs already counted in the Pokédex. */
const DEX_COUNTED = 'dexCounted';
/** The scene shown, picked in the layout editor. */
const BIOME = 'biome';
const SEASON = 'season';
/** Layout files bigger than this are not read. */
const MAX_LAYOUT_BYTES = 256 * 1024;
const roster = pokedex.species as Species[];
/** The `pokeAgents.language` setting, or the VS Code display language for `auto`. */
const uiLanguage = (): Lang => {
  const picked = vscode.workspace.getConfiguration('pokeAgents').get<string>('language', 'auto');
  return picked === 'english' ? 'en' : picked === 'french' ? 'fr' : picked === 'spanish' ? 'es' : picked === 'korean' ? 'ko' : langOf(vscode.env.language);
};
const HOST_TEXT: Record<Lang, Record<string, string>> = { en: {}, fr: hostFr, es: hostEs, ko: hostKo };
/** Messages of the extension in the language of the setting; `{0}` and on are filled from `args`. */
const tr = (message: string, ...args: (string | number)[]): string =>
  (HOST_TEXT[uiLanguage()][message] ?? message).replace(/\{(\d+)\}/g, (m, i: string) => (Number(i) < args.length ? String(args[Number(i)]) : m));

/** Sessions only a program drives are shown too. */
const showToolSessions = (): boolean => vscode.workspace.getConfiguration('pokeAgents').get<boolean>('showToolSessions', false);

/** The launch command from the user settings only: it runs in a shell, so a workspace must not set it. */
const launchCommand = (): string => {
  const value = vscode.workspace.getConfiguration('pokeAgents').inspect<string>('launchCommand')?.globalValue;
  return typeof value === 'string' ? value.trim() : '';
};

function watchOptions(): WatchOptions {
  const config = vscode.workspace.getConfiguration('pokeAgents');
  const minutes = config.get<number>('activeMinutes', 20);
  return {
    roots: config.get<string[]>('sessionRoots', []),
    // 0: sessions never leave the lab, and a reload brings back the ones of the last 20 minutes
    activeMs: (minutes > 0 ? minutes : 20) * 60_000,
    keep: !(minutes > 0),
    scope: config.get<'workspace' | 'all'>('scope', 'workspace'),
    workspaceFolders: (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath),
  };
}

function viewConfig(overrides: Record<string, Override>): ViewConfig {
  const config = vscode.workspace.getConfiguration('pokeAgents');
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
    defaultPokemon: cleanPokemon(config.get('defaultPokemon')),
    generations: Array.isArray(gens) ? gens.filter((g): g is number => Number.isInteger(g)) : [],
    types: Array.isArray(types) ? types.filter((t): t is string => typeof t === 'string').map((t) => t.toLowerCase()) : [],
    names: config.get<boolean>('showNames', true),
    bubbles: config.get<boolean>('showBubbles', true),
    links: config.get<boolean>('showTeamLinks', true),
    reducedMotion: config.get<boolean>('reducedMotion', false),
    timeOfDay: config.get<'clock' | 'day' | 'night'>('timeOfDay', 'clock'),
    weather: config.get<boolean>('weather', true),
    language: uiLanguage(),
    evolution: config.get<boolean>('evolution', true),
    frameRate: config.get<number>('frameRate', 30) === 60 ? 60 : 30,
    overrides,
  };
}

/** Read by the end-to-end tests only. */
export interface TestApi {
  /** The agents last posted to a loaded lab. */
  posted(): AgentView[] | undefined;
  /** The page of the lab, as last built. */
  html(): string | undefined;
  /** How many times the lab said it is ready, once per load. */
  readies(): number;
  /** Handles a message as if the lab sent it. */
  receive(message: ViewMessage): void;
}

export function activate(context: vscode.ExtensionContext): TestApi | undefined {
  const sprites = new SpriteCache(path.join(context.globalStorageUri.fsPath, 'sprites'), fetch, spriteRevs);
  const overrides = () => context.globalState.get<Record<string, Override>>(OVERRIDES, {});
  const postConfig = () => view.post({ type: 'config', config: viewConfig(overrides()) });
  const postSettings = () => {
    const config = vscode.workspace.getConfiguration('pokeAgents');
    // the command is read from the user settings only, like when it runs
    view.post({ type: 'settings', values: Object.fromEntries(SETTINGS.map((s) => [s.key, s.type === 'text' ? config.inspect(s.key)?.globalValue : config.get(s.key)])) });
  };
  /** Writes a checked value where the current one comes from, so a workspace value does not hide the change. */
  const writeSetting = async (key: string, value: unknown) => {
    const clean = cleanSetting(key, value);
    if (clean === undefined) return;
    const config = vscode.workspace.getConfiguration('pokeAgents');
    const target = config.inspect(key)?.workspaceValue !== undefined ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;
    await config.update(key, clean, target);
  };

  /** Asks for a link or text setting in an input box: the panel edits every setting without the settings editor. */
  const editSetting = async (key: string) => {
    const config = vscode.workspace.getConfiguration('pokeAgents');
    if (key === 'launchCommand') {
      const typed = await vscode.window.showInputBox({
        title: tr('Agent command'),
        prompt: tr('Command that starts an agent in a terminal. Saved in your user settings as Poke Agents: Launch Command.'),
        value: launchCommand(),
        ignoreFocusOut: true,
      });
      // the command runs in a shell: the user settings only, like when it is read
      if (typed !== undefined) await config.update(key, typed.trim() || undefined, vscode.ConfigurationTarget.Global);
      return;
    }
    const ask = {
      sessionRoots: [tr('Extra session folders'), tr('Folders holding agent session transcripts, separated by ;')],
      speciesByAgentType: [tr('Species by agent type'), tr('Species per agent type, as type = species pairs separated by commas. Use orchestrator for top-level agents.')],
    }[key];
    if (!ask) return;
    const typed = await vscode.window.showInputBox({
      title: ask[0],
      prompt: ask[1],
      value: settingText(key, config.get(key)),
      placeHolder: key === 'speciesByAgentType' ? 'orchestrator = Pikachu, Explore = Abra, Plan = 65' : undefined,
      validateInput: (text) => (parseSettingText(key, text) === undefined ? tr('Write each pair as type = species.') : undefined),
      ignoreFocusOut: true,
    });
    const value = typed === undefined ? undefined : parseSettingText(key, typed);
    if (value === undefined) return;
    const target = config.inspect(key)?.workspaceValue !== undefined ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;
    await config.update(key, value, target);
  };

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
      title: tr('Pokémon nickname'),
      prompt: tr('Nickname for "{0}". Leave empty to remove it.', title),
      value: current?.nickname ?? '',
      validateInput: (v) => (v.trim().length > NICKNAME_MAX ? tr('Up to {0} characters.', NICKNAME_MAX) : undefined),
    });
    // read again: the species or shiny state may have changed while the box was open
    if (nickname !== undefined) await saveOverride(id, { ...overrides()[id], nickname });
  };

  /** The scene picked in the layout editor; each one keeps its own layout. */
  const biome = (): Biome => cleanBiome(context.globalState.get(BIOME));
  /** The saved layout of the biome, sanitized again as it may come from an older version; none is the default one. */
  const postLayout = () => view.post({ type: 'layout', layout: cleanLayout(context.globalState.get(layoutKey(biome()))), biome: biome(), season: cleanSeason(context.globalState.get(SEASON)) });
  /** A layout where every activity keeps a workstation in reach, or undefined. */
  const usable = (value: unknown) => {
    const clean = cleanLayout(value);
    return clean && !survey(clean).missing.length ? clean : undefined;
  };
  const saveLayout = async (value: unknown) => {
    const clean = usable(value);
    if (value !== undefined && !clean) return;
    await context.globalState.update(layoutKey(biome()), clean);
    postLayout();
  };
  const exportLayout = async (value: unknown) => {
    const clean = cleanLayout(value);
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri;
    const target =
      clean && (await vscode.window.showSaveDialog({ defaultUri: folder && vscode.Uri.joinPath(folder, 'lab-layout.json'), filters: { [tr('Lab layout')]: ['json'] }, saveLabel: tr('Export') }));
    if (!target) return;
    try {
      await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(`${JSON.stringify(clean, null, 2)}\n`));
    } catch {
      void vscode.window.showWarningMessage(tr('Poke Agents: cannot write {0}.', path.basename(target.fsPath)));
    }
  };
  const importLayout = async () => {
    const [file] = (await vscode.window.showOpenDialog({ canSelectMany: false, filters: { [tr('Lab layout')]: ['json'] }, openLabel: tr('Import') })) ?? [];
    if (!file) return;
    const name = path.basename(file.fsPath);
    let raw: unknown;
    try {
      if ((await vscode.workspace.fs.stat(file)).size <= MAX_LAYOUT_BYTES) raw = JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(file)));
    } catch {
      // unreadable or not JSON: refused below
    }
    const clean = cleanLayout(raw);
    const missing = clean ? survey(clean).missing : [];
    if (!clean || missing.length) {
      const why = clean ? tr('Poke Agents: {0} leaves no workstation in reach for {1}.', name, missing.join(', ')) : tr('Poke Agents: {0} is not a lab layout.', name);
      void vscode.window.showWarningMessage(why);
      return;
    }
    const items = (raw as { items: unknown[] }).items.length;
    if (items > clean.items.length) void vscode.window.showInformationMessage(tr('Poke Agents: {0} of the {1} pieces in {2} did not fit and were left out.', items - clean.items.length, items, name));
    await context.globalState.update(layoutKey(biome()), clean);
    postLayout();
  };

  /** Writes the statistics of every session, finished sub-agents included, where the user picks. */
  const exportStats = async () => {
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri;
    const target = await vscode.window.showSaveDialog({ defaultUri: folder && vscode.Uri.joinPath(folder, 'agent-stats.json'), filters: { [tr('Session statistics')]: ['json'] }, saveLabel: tr('Export') });
    if (!target) return;
    try {
      await vscode.workspace.fs.writeFile(target, new TextEncoder().encode(statsJson(sessionStats(watcher.store.all()), Date.now())));
    } catch {
      void vscode.window.showWarningMessage(tr('Poke Agents: cannot write {0}.', path.basename(target.fsPath)));
    }
  };

  const launches = new Launches<vscode.Terminal>();
  /** Opens a terminal running the launch command; asks for the command the first time. */
  const launch = async (speciesId: unknown, shiny: unknown, form: unknown) => {
    const species = roster.find((s) => s.id === speciesId);
    let command = launchCommand();
    if (!command) {
      const typed = await vscode.window.showInputBox({
        title: tr('Agent command'),
        prompt: tr('Command that starts an agent in a terminal. Saved in your user settings as Poke Agents: Launch Command.'),
        ignoreFocusOut: true,
      });
      command = typed?.trim() ?? '';
      if (!command) return;
      await vscode.workspace.getConfiguration('pokeAgents').update('launchCommand', command, vscode.ConfigurationTarget.Global);
    }
    const cwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const terminal = vscode.window.createTerminal({ name: `Poke Agents: ${species?.name ?? tr('new agent')}`, cwd });
    launches.add({ terminal, cwd, at: Date.now(), species: species?.id, shiny: shiny === true, form: species?.forms?.find((f) => f.key === form)?.key });
    terminal.show();
    terminal.sendText(command);
  };
  /** Sub-agents show the terminal of their session. */
  const focusTerminal = (id: string) => {
    const sessionId = agents.find((a) => a.id === id)?.sessionId;
    if (sessionId) launches.terminalOf(sessionId)?.show();
  };

  /** Agent to select once a lab opened from a notification has loaded. */
  let selectOnReady: string | undefined;
  const showAgent = async (id: string) => {
    const loaded = view.webview !== undefined;
    if (!loaded) selectOnReady = id;
    await view.reveal();
    if (loaded) view.post({ type: 'select', id });
  };
  const notifier = new WaitNotifier();
  /** Tells the user about agents that started waiting, unless the lab is already in front of them; the view plays its own chime. */
  const notifyWaiting = (now: number) => {
    const due = notifier.due(agents, now);
    if (!due.length || !vscode.workspace.getConfiguration('pokeAgents').get<boolean>('notifyWaiting', true)) return;
    if (vscode.window.state.focused && view.visible) return;
    for (const agent of due) {
      const name = overrides()[agent.id]?.nickname ?? agent.title;
      const text = agent.question
        ? tr('Poke Agents: {0} waits for you: {1}', name, agent.question)
        : agent.maybeWaiting
          ? tr('Poke Agents: {0} may be waiting for your approval.', name)
          : tr('Poke Agents: {0} waits for you.', name);
      const [show, terminal] = [tr('Show'), tr('Terminal')];
      const actions = launches.terminalOf(agent.sessionId) ? [show, terminal] : [show];
      void vscode.window.showInformationMessage(text, ...actions).then((pick) => {
        if (pick === show) void showAgent(agent.id);
        else if (pick === terminal) focusTerminal(agent.id);
      });
    }
  };

  let agents: AgentView[] = [];
  let sent = '';
  /** The webview said it is ready; from then on posted agents reach it. */
  let ready = false;
  let posted: AgentView[] | undefined;
  let readies = 0;
  const publish = (force = false) => {
    const json = JSON.stringify(agents);
    if (!force && json === sent) return;
    sent = json;
    if (ready) posted = agents;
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
      ready = true;
      readies++;
      postConfig();
      postSettings();
      publish(true);
      postDex();
      postLayout();
      if (selectOnReady) view.post({ type: 'select', id: selectOnReady });
      selectOnReady = undefined;
    } else if (m.type === 'sprite' && typeof m.key === 'string') void sendSprite(m.key);
    else if (m.type === 'seen') void see(m);
    else if (m.type === 'override' && typeof m.id === 'string') void saveOverride(m.id, m.override);
    else if (m.type === 'rename' && typeof m.id === 'string') void rename(m.id, String(m.title ?? ''));
    else if (m.type === 'setting' && typeof m.key === 'string') void writeSetting(m.key, m.value);
    else if (m.type === 'move') view.move();
    else if (m.type === 'editSetting' && typeof m.key === 'string') void editSetting(m.key);
    else if (m.type === 'runTool' && TOOLS.some((t) => t.command === m.command)) void vscode.commands.executeCommand(`pokeAgents.${m.command}`);
    else if (m.type === 'open' && typeof m.path === 'string' && path.isAbsolute(m.path)) {
      const file = m.path;
      vscode.window.showTextDocument(vscode.Uri.file(file), { preview: true }).then(undefined, () => {
        void vscode.window.showWarningMessage(tr('Poke Agents: cannot open {0}.', path.basename(file)));
      });
    } else if (m.type === 'layout') void saveLayout(m.layout);
    else if (m.type === 'biome') void context.globalState.update(BIOME, cleanBiome(m.biome)).then(postLayout);
    else if (m.type === 'season') void context.globalState.update(SEASON, cleanSeason(m.season)).then(postLayout);
    else if (m.type === 'exportLayout') void exportLayout(m.layout);
    else if (m.type === 'importLayout') void importLayout();
    else if (m.type === 'launch') void launch(m.species, m.shiny, m.form);
    else if (m.type === 'focusTerminal' && typeof m.id === 'string') focusTerminal(m.id);
    else if (m.type === 'stats') view.post({ type: 'stats', sessions: sessionStats(watcher.store.all()) });
    else if (m.type === 'exportStats') void exportStats();
    else if ((m.type === 'watch' || m.type === 'look') && typeof m.id === 'string' && typeof m.name === 'string') {
      const key = typeof m.key === 'string' ? m.key : undefined;
      const level = Number.isInteger(m.level) ? m.level : undefined;
      const target = { id: m.id, name: m.name.slice(0, 60), key, level };
      if (m.type === 'watch') void live.watch(target, agents);
      else live.look(target);
    }
  };

  const storage = context.globalStorageUri.fsPath;
  const { script, spool } = hookPaths(storage);
  /** The CLI settings files next to the transcript roots, filtered, one picked when there are several. */
  const pickSettings = async (keep: (file: string) => Promise<boolean>, none: string): Promise<string | undefined> => {
    const files: string[] = [];
    for (const file of settingsFiles(await discoverRoots(watchOptions().roots))) if (await keep(file)) files.push(file);
    if (!files.length) void vscode.window.showInformationMessage(none);
    return files.length > 1 ? vscode.window.showQuickPick(files, { placeHolder: tr('Settings file of the agent CLI') }) : files[0];
  };
  const fail = (e: unknown) => void vscode.window.showWarningMessage(`Poke Agents: ${e instanceof Error ? e.message : String(e)}`);

  const installCommand = async () => {
    const install = tr('Install');
    const file = await pickSettings(async () => true, tr('Poke Agents: no agent CLI folder with a projects folder was found.'));
    if (!file) return;
    const shown = cliPaths(file, storage) ?? { script, spool };
    const answer = await vscode.window.showWarningMessage(
      tr('Add Poke Agents hooks to {0}?', file),
      {
        modal: true,
        detail: tr(
          'The agent CLI will run "node {0}" on these events: {1}. The script only appends small JSON lines (session id, event name, notification text) under {2}. Your other settings and hooks are kept, and the file is backed up next to itself first. Undo it with "Poke Agents: Remove Agent CLI Hooks".',
          shown.script,
          HOOK_EVENTS.join(', '),
          shown.spool,
        ),
      },
      install,
    );
    if (answer !== install) return;
    try {
      const copy = await installHooks(file, vscode.Uri.joinPath(context.extensionUri, 'dist', 'hook.cjs').fsPath, storage);
      void vscode.window.showInformationMessage(copy ? tr('Poke Agents: hooks installed, backup at {0}. Agent sessions started from now on report their events.', copy) : tr('Poke Agents: hooks installed. Agent sessions started from now on report their events.'));
    } catch (e) {
      fail(e);
    }
  };
  const removeCommand = async () => {
    const remove = tr('Remove');
    const file = await pickSettings(hasHooksIn, tr('Poke Agents: no Poke Agents hooks were found.'));
    if (!file) return;
    const answer = await vscode.window.showWarningMessage(
      tr('Remove the Poke Agents hooks from {0}?', file),
      { modal: true, detail: tr('Only the entries running the Poke Agents hook script are removed; the file is backed up next to itself first.') },
      remove,
    );
    if (answer !== remove) return;
    try {
      const copy = await uninstallHooks(file);
      void vscode.window.showInformationMessage(copy ? tr('Poke Agents: hooks removed, backup at {0}.', copy) : tr('Poke Agents: hooks removed.'));
    } catch (e) {
      fail(e);
    }
  };

  /** Downloads every sprite of the chosen generations so the lab works offline. */
  const prefetchCommand = async () => {
    const gens = [...new Set(roster.map((s) => s.gen))].sort((a, b) => a - b);
    const items = [
      { label: tr('All generations'), gens: [] as number[] },
      ...gens.map((g) => ({ label: tr('Generation {0}', g), gens: [g] })),
    ].map((item) => ({ ...item, description: tr('{0} sprites', spriteKeys(roster, item.gens).length) }));
    const pick = await vscode.window.showQuickPick(items, { placeHolder: tr('Sprites to download for offline use') });
    if (!pick) return;
    const keys = spriteKeys(roster, pick.gens);
    let done = 0;
    let failed = 0;
    let stopped = false;
    await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: tr('Poke Agents: downloading sprites'), cancellable: true },
      async (progress, token) => {
        progress.report({ message: `0 / ${keys.length}` });
        // six folders at a time, each fetching its sheets in parallel; lower it if the sprite host throttles
        await eachLimit(keys, 6, async (key) => {
          // a folder without any sheet cannot show up in the lab
          if (!(await sprites.ensure(key).then((info) => Object.keys(info.anims).length, () => 0))) failed++;
          progress.report({ message: `${++done} / ${keys.length}`, increment: 100 / keys.length });
        }, () => token.isCancellationRequested);
        stopped = token.isCancellationRequested;
      },
    );
    if (stopped) void vscode.window.showInformationMessage(tr('Poke Agents: download stopped after {0} of {1} sprites.', done, keys.length));
    else if (failed) void vscode.window.showWarningMessage(tr('Poke Agents: {0} of {1} sprites could not be downloaded. Run the command again to retry them.', failed, keys.length));
    else void vscode.window.showInformationMessage(tr('Poke Agents: {0} sprites ready for offline use.', keys.length));
  };

  const view = new LabViewProvider(context.extensionUri, onMessage, () => [vscode.Uri.file(sprites.dir)], uiLanguage, () => ({
    moved: tr('The lab is open in an editor tab.'),
    back: tr('Bring it back here'),
  }));
  /** Agents whose choices are being copied from a former id. */
  const inheriting = new Set<string>();
  const live = new LivePanel({
    extensionUri: context.extensionUri,
    roots: () => [vscode.Uri.file(sprites.dir)],
    language: uiLanguage,
    transcripts: (id) => watcher.transcripts(id),
    sprite: (key) => sprites.ensure(key).then((info) => ({ folder: sprites.folder(key), info })),
    tr,
  });
  const watcher = new SessionWatcher(() => ({ ...watchOptions(), spool }), (next) => {
    agents = next;
    live.agents(next);
    // a resumed session loaded along another chain of transcripts gets another id: it keeps its lab choices
    for (const a of next) {
      const inherited = a.kind === 'orchestrator' && !inheriting.has(a.id) ? inheritedOverride(overrides(), a.id, watcher.store.formerIds(a.id)) : undefined;
      if (inherited) {
        inheriting.add(a.id);
        void saveOverride(a.id, inherited);
      }
    }
    for (const { sessionId, launch } of launches.update(next, Date.now())) {
      if (launch.species) void saveOverride(sessionId, { ...overrides()[sessionId], species: launch.species, shiny: launch.shiny, form: launch.form });
    }
    publish();
    notifyWaiting(Date.now());
  });
  watcher.store.showPrograms = showToolSessions();
  watcher.onLines = (id, lines) => live.lines(id, lines);
  watcher.start();
  context.subscriptions.push({ dispose: () => live.dispose() });

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(LabViewProvider.id, view, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('pokeAgents.show', () => view.reveal()),
    vscode.commands.registerCommand('pokeAgents.openInEditor', () => view.openInTab()),
    vscode.commands.registerCommand('pokeAgents.prefetchSprites', prefetchCommand),
    vscode.commands.registerCommand('pokeAgents.clearSpriteCache', async () => {
      const clear = tr('Clear');
      const size = formatBytes(await sprites.size(), vscode.env.language);
      const answer = await vscode.window.showWarningMessage(
        tr('Clear the Pokémon sprite cache ({0})?', size),
        { modal: true, detail: tr('Sprites will download again when needed, so the lab needs the network until then.') },
        clear,
      );
      if (answer !== clear) return;
      await sprites.clear();
      void vscode.window.showInformationMessage(tr('Pokémon sprite cache cleared. Sprites will download again when needed.'));
    }),
    vscode.commands.registerCommand('pokeAgents.resetCustomizations', async () => {
      const answer = await vscode.window.showWarningMessage(
        tr('Reset every Pokémon choice, shiny toggle and nickname you made for your agents?'),
        { modal: true },
        tr('Reset'),
      );
      if (answer !== tr('Reset')) return;
      await context.globalState.update(OVERRIDES, undefined);
      postConfig();
    }),
    vscode.commands.registerCommand('pokeAgents.resetPokedex', async () => {
      const answer = await vscode.window.showWarningMessage(tr('Forget every Pokémon your agents met in the lab?'), { modal: true }, tr('Reset'));
      if (answer !== tr('Reset')) return;
      await Promise.all([context.globalState.update(DEX, undefined), context.globalState.update(DEX_COUNTED, undefined)]);
      postDex();
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration('pokeAgents')) return;
      // the page is built in its language: draw it again
      if (e.affectsConfiguration('pokeAgents.language')) view.reload();
      watcher.refresh();
      watcher.store.showPrograms = showToolSessions();
      postConfig();
      postSettings();
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => watcher.refresh()),
    { dispose: () => watcher.dispose() },
    vscode.window.onDidCloseTerminal((t) => launches.closed(t)),
    vscode.commands.registerCommand('pokeAgents.installHooks', installCommand),
    vscode.commands.registerCommand('pokeAgents.removeHooks', removeCommand),
    vscode.commands.registerCommand('pokeAgents.resetLayout', async () => {
      const answer = await vscode.window.showWarningMessage(tr('Put the lab furniture and floors back the way they came?'), { modal: true }, tr('Reset'));
      if (answer !== tr('Reset')) return;
      await context.globalState.update(layoutKey(biome()), undefined);
      postLayout();
    }),
  );
  return context.extensionMode === vscode.ExtensionMode.Test
    ? { posted: () => posted, html: () => view.webview?.html, readies: () => readies, receive: onMessage }
    : undefined;
}

export function deactivate(): void {}
