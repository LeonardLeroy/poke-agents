/**
 * Browser stand-in for the extension host. Replays a scripted team session through the real
 * transcript parser and agent store, so the preview shows what VS Code would show.
 * Sprites come straight from Sprite Collab; overrides and the lab layout live in localStorage. Settings start from the URL,
 * then the ⚙ panel changes them in memory:
 * `effect=ball|split|none`, `mode=family|random|parent`, `shiny=<n>`, `names=0`, `bubbles=0`, `links=0`,
 * `reduced`, `time=day|night`, `biome=lab|forest|beach|cave|snow`, `season=spring|summer|autumn|winter`, `weather=0`, `fps=60`, `lang=fr|es` (French or Spanish interface and species names), `type=<agent type>:<species>`, `gen=<n>` and `types=<type>` (all repeatable).
 * `?sheet` overlays the bitmap font and bubble icons for visual checks; `at=<s>` starts the session that many
 * seconds in, with every Pokémon already at its spot. `sky=rain|sun|sand|clear` forces the weather.
 * The + button logs the terminal it would open; a new session appears in it a few seconds later (until the loop restarts).
 * Background commands and a monitor run in the basement from about 32 s in (`at=45` shows them running);
 * `basement` opens the basement view at start.
 * `perf` shows the draw cost of the last frames (mean and worst, in ms) and the frame rate in a corner.
 * `context=<n>` fills the orchestrator's context window to `n` percent, to try the giant and its red cloud.
 */
import { noticeLine, promptLine, resultLine, textLine, titleLine, toolLine } from '../../test/fixtures.ts';
import { AgentStore } from '../core/agents.ts';
import { parseAnimData, pickWanted, SPRITE_SOURCE } from '../core/animdata.ts';
import { Launches } from '../core/launch.ts';
import { cleanBiome, layoutKey } from '../core/biome.ts';
import { cleanSeason } from '../core/season.ts';
import { CONTEXT_WINDOW } from '../core/context.ts';
import { cleanLayout, type Layout, survey } from '../core/layout.ts';
import { type Dex, recordSeen } from '../core/pokedex.ts';
import { langOf } from '../core/i18n.ts';
import { cleanPokemon, cleanSetting, parseSettingText, settingText } from '../core/settings.ts';
import { sessionStats, statsJson } from '../core/stats.ts';
import { parseLine } from '../core/transcript.ts';
import { cleanOverride, DEFAULT_CONFIG, type HostMessage, type Override, type ViewConfig, type ViewMessage } from '../shared/protocol.ts';
import { drawBubble, drawText, LINE_HEIGHT } from '../webview/font.ts';
import { C, makeCanvas, Pix } from '../webview/pix.ts';

const LOOP_MS = 100_000;
const OVERRIDES_KEY = 'poke-agents.overrides';
const DEX_KEY = 'poke-agents.dex';
const params = new URLSearchParams(location.search);
// the interface language, read by the webview from the page as VS Code sets it
const lang = params.get('lang');
if (lang === 'fr' || lang === 'es') document.documentElement.lang = lang;
const MAIN = 'dev-main';
const DOCS = 'dev-docs';
const REVIEW = 'dev-review';

interface Step {
  at: number;
  run(t: number): void;
}

/** The orchestrator plans, splits into sub-agents, waits on a command, fixes a failing test, asks, ships. */
function script(store: AgentStore): Step[] {
  const steps: Step[] = [];
  let n = 0;
  const at = (s: number, run: (t: number) => void) => steps.push({ at: s * 1000, run });
  const feed = (agent: string, line: string) => store.apply(agent, parseLine(line));
  const tool = (agent: string, s: number, dur: number, name: string, input: Record<string, unknown>, error = false) => {
    const id = `tool_${++n}`;
    at(s, (t) => feed(agent, toolLine(id, name, input, t)));
    at(s + dur, (t) => feed(agent, resultLine(id, t, error)));
    return id;
  };
  /** A command or monitor left running in the basement; it reports back at `done` with that status. */
  const bg = (agent: string, s: number, name: string, input: Record<string, unknown>, task: string, done?: [number, string]) => {
    const id = `tool_${++n}`;
    at(s, (t) => feed(agent, toolLine(id, name, input, t)));
    const launch = name === 'Monitor' ? { taskId: task } : { stdout: '', backgroundTaskId: task };
    at(s + 0.5, (t) => feed(agent, resultLine(id, t, false, { toolUseResult: launch })));
    if (done) at(done[0], (t) => feed(agent, noticeLine(task, t, done[1])));
  };
  const end = (agent: string, s: number, text: string) => at(s, (t) => feed(agent, textLine(text, t)));
  const spawn = (s: number, until: number, type: string, description: string, body: (sub: string) => void, from = MAIN) =>
    body(`${MAIN}/${tool(from, s, until - s, 'Agent', { description, subagent_type: type, prompt: description })}`);
  const todos = (items: [string, string][]) => ({ todos: items.map(([content, status]) => ({ content, status })) });

  at(0, (t) => {
    feed(MAIN, titleLine('Add OAuth login'));
    feed(MAIN, promptLine('Add GitHub OAuth login, with tests and docs', t));
  });
  tool(MAIN, 1, 2.5, 'TodoWrite', todos([['Map the auth module', 'in_progress'], ['Research provider docs', 'pending'], ['Implement the OAuth flow', 'pending'], ['Write tests and docs', 'pending']]));
  tool(MAIN, 4, 2, 'Read', { file_path: '/work/app/src/auth/session.ts' });
  tool(MAIN, 6.5, 1.5, 'Grep', { pattern: 'createSession' });
  spawn(8.5, 31, 'Explore', 'Map the auth module', (sub) => {
    tool(sub, 9.5, 1.5, 'Glob', { pattern: 'src/**/*.ts' });
    tool(sub, 11.5, 2, 'Read', { file_path: '/work/app/src/auth/index.ts' });
    // a sub-agent of a sub-agent, spawned while its parent waits
    spawn(14, 24, 'Explore', 'Trace token refresh', (nested) => {
      tool(nested, 15, 2, 'Grep', { pattern: 'refreshToken' });
      tool(nested, 17.5, 2, 'Read', { file_path: '/work/app/src/auth/tokens.ts' });
      tool(nested, 20, 3, 'Read', { file_path: '/work/app/src/http/client.ts' });
      end(nested, 23.5, 'Tokens refresh in the HTTP client.');
    }, sub);
    tool(sub, 25, 2, 'Read', { file_path: '/work/app/src/auth/session.ts' });
    tool(sub, 27.5, 1.5, 'Read', { file_path: '/work/app/package.json' });
    end(sub, 29.5, 'Session and token modules mapped.');
  });
  spawn(9, 27, 'general-purpose', 'Research provider docs', (sub) => {
    tool(sub, 10, 3, 'WebSearch', { query: 'GitHub OAuth device flow' });
    tool(sub, 13.5, 4, 'WebFetch', { url: 'https://docs.github.com/en/apps/oauth-apps' });
    tool(sub, 18, 4, 'WebFetch', { url: 'https://datatracker.ietf.org/doc/html/rfc6749' });
    end(sub, 25.5, 'Device flow fits best.');
  });
  spawn(9.5, 22, 'Plan', 'Design the login flow', (sub) => {
    tool(sub, 10.5, 2, 'TodoWrite', todos([['Token storage', 'in_progress'], ['Callback route', 'pending']]));
    tool(sub, 13, 3, 'Read', { file_path: '/work/app/docs/architecture.md' });
    tool(sub, 17, 2, 'ExitPlanMode', { plan: 'Store tokens in the keychain.' });
    end(sub, 20.5, 'Plan ready.');
  });
  // a second session starts mid-run and walks in through the door
  at(30, (t) => {
    store.ensureSession(REVIEW, t);
    feed(REVIEW, titleLine('Review open PRs'));
    feed(REVIEW, promptLine('Review the open pull requests', t));
  });
  tool(REVIEW, 31, 4, 'Bash', { command: 'gh pr list', description: 'List open pull requests' });
  // a long think between two tools, spent in the meditation corner
  tool(REVIEW, 54, 3, 'Read', { file_path: '/work/app/src/auth/oauth.ts' });
  end(REVIEW, 60, 'Both pull requests look good.');
  // background work runs in the basement: a dev server, a monitor, an audit that fails, a stop
  bg(MAIN, 31.5, 'Bash', { command: 'npm run dev', description: 'Start the dev server', run_in_background: true }, 'bg-dev');
  bg(REVIEW, 36, 'Monitor', { command: 'tail -f ci.log', description: 'Watch the CI logs' }, 'bg-ci', [58, 'completed']);
  bg(REVIEW, 42, 'Bash', { command: 'npm audit', run_in_background: true }, 'bg-audit', [52, 'failed']);
  tool(MAIN, 45, 1, 'TaskOutput', { task_id: 'bg-dev' });
  tool(MAIN, 79, 0.5, 'TaskStop', { task_id: 'bg-dev' });
  tool(MAIN, 32, 3, 'Write', { file_path: '/work/app/src/auth/oauth.ts' });
  tool(MAIN, 35.5, 2.5, 'Edit', { file_path: '/work/app/src/auth/session.ts' });
  tool(MAIN, 38.5, 10, 'Bash', { command: 'npm test', description: 'Run the test suite' }, true);
  spawn(49, 66, 'general-purpose', 'Fix the failing token test', (sub) => {
    tool(sub, 50, 2, 'Read', { file_path: '/work/app/test/oauth.test.ts' });
    tool(sub, 52.5, 2, 'Edit', { file_path: '/work/app/test/oauth.test.ts' });
    tool(sub, 55, 4, 'Bash', { command: 'npm test -- oauth' }, true);
    tool(sub, 59.5, 2, 'Edit', { file_path: '/work/app/src/auth/oauth.ts' });
    tool(sub, 62, 3, 'Bash', { command: 'npm test -- oauth' });
    end(sub, 65.5, 'Tests pass.');
  });
  spawn(49.5, 60, 'docs-writer', 'Document the login flow', (sub) => {
    tool(sub, 50.5, 2, 'Read', { file_path: '/work/app/README.md' });
    tool(sub, 53, 3, 'Edit', { file_path: '/work/app/README.md' });
    tool(sub, 56.5, 2.5, 'Write', { file_path: '/work/app/docs/oauth.md' });
    end(sub, 59.5, 'Docs written.');
  });
  tool(MAIN, 66.5, 4, 'mcp__preview__deploy', { branch: 'feat/oauth' });
  tool(MAIN, 71, 8, 'AskUserQuestion', { questions: [{ question: 'Ship it?' }] });
  tool(MAIN, 79.5, 2, 'Bash', { command: 'git commit -m "feat: oauth login"' });
  end(MAIN, 82, 'OAuth login is in, with tests and docs.');
  return steps.sort((a, b) => a.at - b.at);
}

let store = new AgentStore();
let steps: Step[] = [];
let next = 0;
let t0 = 0;

function restart(now: number): void {
  store = new AgentStore();
  t0 = now;
  next = 0;
  store.ensureSession(MAIN, now);
  // a second session idle for long enough to be asleep
  const old = now - 7 * 60_000;
  store.ensureSession(DOCS, old);
  for (const line of [titleLine('Docs cleanup'), promptLine('Tidy the changelog', old), toolLine('d1', 'Edit', { file_path: '/work/app/CHANGELOG.md' }, old + 3000), resultLine('d1', old + 5000), textLine('Changelog tidied.', old + 8000)]) {
    store.apply(DOCS, parseLine(line));
  }
  steps = script(store);
}

const send = (data: HostMessage) => window.dispatchEvent(new MessageEvent('message', { data }));

async function sprite(key: string): Promise<void> {
  try {
    const res = await fetch(`${SPRITE_SOURCE}${key}/AnimData.xml`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    send({ type: 'sprite', key, base: SPRITE_SOURCE + key, info: pickWanted(parseAnimData(await res.text())) });
  } catch (e) {
    send({ type: 'sprite', key, error: String(e) });
  }
}

const overrides = (): Record<string, Override> => JSON.parse(localStorage.getItem(OVERRIDES_KEY) ?? '{}');

const pick = <T extends string>(name: string, values: readonly T[], fallback: T): T => {
  const value = params.get(name) as T;
  return values.includes(value) ? value : fallback;
};
const flag = (name: string) => params.get(name) !== '0';
/** Values of the settings by key, as in the VS Code configuration. */
const settings: Record<string, unknown> = {
  scope: 'workspace',
  activeMinutes: 20,
  showToolSessions: false,
  launchCommand: '',
  sessionRoots: [],
  spawnEffect: pick('effect', ['split', 'ball', 'none'], 'split'),
  defaultPokemon: params.has('default') ? { species: params.get('default') } : {},
  speciesMode: pick('mode', ['family', 'random', 'parent'], 'family'),
  generations: params.getAll('gen').map(Number),
  types: params.getAll('types'),
  shinyRate: params.has('shiny') ? Number(params.get('shiny')) || 0 : 32,
  evolution: flag('evolution'),
  speciesByAgentType: Object.fromEntries(params.getAll('type').map((pair) => [pair.split(':')[0]!, pair.split(':')[1] ?? ''])),
  showNames: flag('names'),
  showBubbles: flag('bubbles'),
  showTeamLinks: flag('links'),
  reducedMotion: params.has('reduced'),
  timeOfDay: pick('time', ['clock', 'day', 'night'], 'clock'),
  weather: flag('weather'),
  language: lang === 'fr' ? 'french' : lang === 'es' ? 'spanish' : 'auto',
  frameRate: params.get('fps') === '60' ? 60 : 30,
};

function config(): ViewConfig {
  const s = settings as Record<string, never>;
  return {
    ...DEFAULT_CONFIG,
    spawnEffect: s.spawnEffect,
    speciesMode: s.speciesMode,
    shinyRate: s.shinyRate,
    typeSpecies: s.speciesByAgentType,
    defaultPokemon: cleanPokemon(settings.defaultPokemon),
    generations: s.generations,
    types: s.types,
    names: s.showNames,
    bubbles: s.showBubbles,
    links: s.showTeamLinks,
    reducedMotion: s.reducedMotion,
    timeOfDay: s.timeOfDay,
    weather: s.weather,
    language: settings.language === 'french' ? 'fr' : settings.language === 'spanish' ? 'es' : settings.language === 'english' ? 'en' : langOf(document.documentElement.lang),
    evolution: s.evolution,
    frameRate: s.frameRate,
    overrides: overrides(),
  };
}

function saveOverride(id: string, override: unknown): void {
  const all = overrides();
  delete all[id];
  const clean = cleanOverride(override);
  if (clean) all[id] = clean;
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
  send({ type: 'config', config: config() });
}

const dexState = (): { dex: Dex; counted: string[] } => JSON.parse(localStorage.getItem(DEX_KEY) ?? '{"dex":{},"counted":[]}');

/** The scene shown, picked in the layout editor; each keeps its layout under its own key, as in the host. */
let biome = cleanBiome(params.get('biome'));
let season = cleanSeason(params.get('season'));
const layoutStore = () => `poke-agents.${layoutKey(biome)}`;
const storedLayout = () => cleanLayout(JSON.parse(localStorage.getItem(layoutStore()) ?? 'null'));
const sendLayout = () => send({ type: 'layout', layout: storedLayout(), biome, season });

/** Saves a layout every activity can use; none goes back to the default one. */
function saveLayout(layout?: Layout): void {
  const clean = cleanLayout(layout);
  if (clean && !survey(clean).missing.length) localStorage.setItem(layoutStore(), JSON.stringify(clean));
  else if (layout === undefined) localStorage.removeItem(layoutStore());
  sendLayout();
}

/** A download stands in for the save dialog. */
function exportLayout(layout: Layout): void {
  const a = Object.assign(document.createElement('a'), { download: 'lab-layout.json' });
  a.href = URL.createObjectURL(new Blob([`${JSON.stringify(cleanLayout(layout), null, 2)}\n`], { type: 'application/json' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** A file input stands in for the open dialog; the file is checked like the host does. */
function importLayout(): void {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    let layout: Layout | undefined;
    try {
      layout = cleanLayout(JSON.parse(await file.text()));
    } catch {
      // not JSON: refused below
    }
    const missing = layout ? survey(layout).missing : [];
    if (!layout || missing.length) return alert(`${file.name} ${layout ? `leaves no workstation in reach for ${missing.join(', ')}` : 'is not a lab layout'}.`);
    localStorage.setItem(layoutStore(), JSON.stringify(layout));
    sendLayout();
  });
  input.click();
}

/** A download stands in for the save dialog. */
function exportStats(): void {
  const a = Object.assign(document.createElement('a'), { download: 'agent-stats.json' });
  a.href = URL.createObjectURL(new Blob([statsJson(sessionStats(store.all()), Date.now())], { type: 'application/json' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Terminals stand in as their names. */
const launches = new Launches<string>();
let launched = 0;

/** Logs the terminal the host would open, then a new session shows up in it a few seconds later. */
function launch(species?: number, shiny?: boolean, form?: string): void {
  let command = String(settings.launchCommand ?? '');
  if (!command) {
    command = prompt('Command that starts an agent in a terminal')?.trim() ?? '';
    if (!command) return;
    settings.launchCommand = command;
    send({ type: 'settings', values: { ...settings } });
  }
  const terminal = `Poke Agents: ${species ? `#${species}` : 'new agent'} (${++launched})`;
  console.info('launch', { terminal, cwd: '/work/app', command, species, shiny, form });
  launches.add({ terminal, cwd: '/work/app', at: Date.now(), species, shiny, form });
  const id = `dev-launch-${Date.now()}`;
  const feed = (line: string) => store.apply(id, parseLine(line));
  setTimeout(() => {
    const t = Date.now();
    store.ensureSession(id, t);
    feed(promptLine('Look around the repository', t));
    feed(toolLine(`${id}-1`, 'Glob', { pattern: '**/*.ts' }, t + 500));
  }, 3000);
  setTimeout(() => {
    const t = Date.now();
    feed(resultLine(`${id}-1`, t));
    feed(textLine('Ready for the next task.', t + 500));
  }, 9000);
}

function publish(): void {
  const now = Date.now();
  if (now - t0 > LOOP_MS) restart(now);
  while (next < steps.length && steps[next]!.at <= now - t0) steps[next++]!.run(now);
  const agents = store.snapshot(now);
  const context = Number(params.get('context'));
  if (params.has('context') && Number.isFinite(context)) {
    for (const agent of agents) if (agent.kind === 'orchestrator') agent.tokens.context = Math.min(100, Math.max(0, context)) / 100 * CONTEXT_WINDOW;
  }
  for (const { sessionId, launch } of launches.update(agents, now)) {
    if (launch.species) saveOverride(sessionId, { ...overrides()[sessionId], species: launch.species, shiny: launch.shiny, form: launch.form });
  }
  send({ type: 'agents', agents, now });
}

window.mockHost = {
  postMessage(m: ViewMessage) {
    if (m.type === 'ready') {
      send({ type: 'config', config: config() });
      send({ type: 'settings', values: settings });
      send({ type: 'dex', dex: dexState().dex });
      sendLayout();
      publish();
    } else if (m.type === 'sprite') void sprite(m.key);
    else if (m.type === 'seen') {
      const { dex, counted } = dexState();
      const next = recordSeen(dex, counted, m, Date.now());
      if (!next) return;
      localStorage.setItem(DEX_KEY, JSON.stringify(next));
      send({ type: 'dex', dex: next.dex });
    }
    else if (m.type === 'setting') {
      const value = cleanSetting(m.key, m.value);
      if (value === undefined) return;
      settings[m.key] = value;
      // the host reloads the view on a language change, as the page language is read once
      if (m.key === 'language') {
        const short = { french: 'fr', spanish: 'es', english: 'en' }[value as string];
        if (short) params.set('lang', short);
        else params.delete('lang');
        location.search = params.toString();
        return;
      }
      send({ type: 'config', config: config() });
      send({ type: 'settings', values: { ...settings } });
    } else if (m.type === 'editSetting') {
      // the host asks in an input box
      const typed = prompt(m.key, settingText(m.key, settings[m.key]));
      const value = typed === null ? undefined : m.key === 'launchCommand' ? typed.trim() : parseSettingText(m.key, typed);
      if (value === undefined) return;
      settings[m.key] = value;
      send({ type: 'config', config: config() });
      send({ type: 'settings', values: { ...settings } });
    } else if (m.type === 'runTool') console.info('run', m.command);
    else if (m.type === 'override') saveOverride(m.id, m.override);
    else if (m.type === 'rename') {
      const nickname = prompt(`Nickname for "${m.title}"`, overrides()[m.id]?.nickname ?? '');
      if (nickname !== null) saveOverride(m.id, { ...overrides()[m.id], nickname });
    } else if (m.type === 'layout') saveLayout(m.layout);
    else if (m.type === 'biome') {
      biome = cleanBiome(m.biome);
      sendLayout();
    } else if (m.type === 'season') {
      season = cleanSeason(m.season);
      sendLayout();
    } else if (m.type === 'exportLayout') exportLayout(m.layout);
    else if (m.type === 'importLayout') importLayout();
    else if (m.type === 'launch') launch(m.species, m.shiny, m.form);
    else if (m.type === 'stats') send({ type: 'stats', sessions: sessionStats(store.all()) });
    else if (m.type === 'exportStats') exportStats();
    else if (m.type === 'focusTerminal') {
      const sessionId = store.snapshot().find((a) => a.id === m.id)?.sessionId;
      console.info('show terminal', (sessionId && launches.terminalOf(sessionId)) ?? `none: ${m.id} was not launched from the lab`);
    } else if (m.type === 'look') new BroadcastChannel('poke-live').postMessage(m);
    else if (m.type === 'watch') window.open(`live.html?name=${encodeURIComponent(m.name)}${m.key ? `&key=${encodeURIComponent(m.key)}` : ''}${m.level ? `&level=${m.level}` : ''}`, '_blank');
    else if (m.type === 'move') console.info('move the lab to an editor tab or back');
    else console.info('open', m.path);
  },
};
restart(Date.now() - (Number(params.get('at')) || 0) * 1000);
setInterval(publish, 500);

function sheet(): void {
  const lines = [
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789',
    'abcdefghijklmnopqrstuvwxyz',
    `.,:;!?'"-_+=/\\()[]<>#%&*@$^\`|~{}…·×–—`,
    'éèêëàâäçîïôöùûü ÉÈÀÇ ♀♂ ’“”',
    'Pikachu ♂ · Nidoran♀ · Évoli, Florizarre',
  ];
  const icons = ['book', 'pencil', 'terminal', 'magnifier', 'globe', 'checklist', 'ball', 'split', 'alert', 'maybe', 'sleep', 'check', 'cross', 'wrench', 'heart', 'star', 'scroll', 'gear', 'potion', 'map', 'dots'];
  const [canvas, ctx] = makeCanvas(260, lines.length * (LINE_HEIGHT + 1) + 36);
  const p = new Pix(ctx);
  p.rect(0, 0, canvas.width, canvas.height, C.pa2);
  lines.forEach((line, i) => drawText(p, line, 3, 3 + i * (LINE_HEIGHT + 1), C.ink));
  icons.forEach((icon, i) => drawBubble(p, 3 + (i % 16) * 15, canvas.height - 32 + Math.floor(i / 16) * 16, icon, 1000));
  canvas.style.cssText = `position:fixed;left:8px;top:8px;width:${canvas.width * 3}px;image-rendering:pixelated;z-index:9;outline:2px solid #000`;
  document.body.append(canvas);
}
if (location.search.includes('sheet')) addEventListener('DOMContentLoaded', sheet);
