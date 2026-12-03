# Pokémon Agents

Watch your coding agents work as animated Pokémon in a pixel-art lab, right inside VS Code.

Every agent session becomes a Pokémon. When the orchestrator delegates, it splits into
sub-agents that walk to their own workstation: bookshelves when they read, desks when they
write, server racks when they run commands, the map table when they search, the tatami
mats when they think things over. You see who does what, their task list, the files they
touch and when they wait for you.

> Status: early development. See the [milestones](../../milestones) for the roadmap,
> one generation of Pokémon per release.

## Features

- **A living lab.** Library, desks, server racks, map table, radio, workbench, help desk,
  teleporter pad, a meditation corner for long thoughts and a lounge. The sun rises and sets
  in the windows, lamps and screens pool light at night, and nocturnal Pokémon stay up while
  the others doze.
- **A basement for background work.** Commands left running in the background and monitors
  run on machines in a basement under the lab, so the main room stays readable. Each machine
  shows what it runs and who started it, scrolls or swings while it runs, then shows a check
  or a cross and fades out. A Pokémon whose agent starts, checks or stops one climbs down
  the hatch for a moment, and the hatch shows how many tasks run.
- **Weather that follows the work.** Rain streaks the windows while errors pile up, the sun
  comes out after green test runs and a sandstorm blows during big searches.
- **One Pokémon per agent.** Orchestrators start at the first stage of an evolution family
  and their sub-agents a younger stage of the same family. Babies are kept for sub-agents of
  sub-agents, so nesting shows at a glance. Legendary and mythical Pokémon are rare, shinies
  show up from time to time.
- **Type affinities.** Pokémon give off particles of their type while they work: sparks,
  embers, drops, leaves, glows or dust. When several workstations are free they take the
  one closest to the furniture their type likes, Electric types by the server racks,
  Psychic types by the map table, Fire types by the coffee corner.
- **Levels and evolution.** Tool calls, finished todos and finished sub-agents earn
  experience. Pokémon evolve at levels 6 and 12, with a flash of light.
- **A Pokédex.** Every species your agents bring to the lab is recorded with the number of
  sessions and sub-agents that used it, with counters per generation and silhouettes for
  the species still to meet.
- **Delegation you can see.** The orchestrator splits into a glowing copy or throws a ball
  for each sub-agent. Finished sub-agents celebrate and fly back to their parent as light.
- **Faithful animation.** Walk cycles in eight directions, idle, sleep, hurt and gesture
  animations from the PMD Sprite Collab sheets, with ground shadows.
- **Details at a glance.** Activity bubbles, held items for what a Pokémon works on (a
  scroll for docs, a gear for config files, a potion for tests, a map to search), a hover
  card, and a details card for the
  selected agent: task, todo list, files touched, recent actions with durations, tokens,
  model, branch and timers.
- **Sound effects.** Optional original chiptune blips when a sub-agent appears or returns,
  an agent waits for you, or a Pokémon levels up. Off by default; the ♪ button toggles it.
- **Make it yours.** Pick any species for any agent, toggle shiny colors, give nicknames,
  map agent types to species, choose spawn effects, lighting and what is displayed.
- **Rearrange the lab.** Move, turn, add and remove furniture, paint wood, lab tiles, mats,
  carpet or tatami on the floor, and share layouts as JSON files. The editor keeps a
  workstation for every activity within reach of the door.

## Using the lab

Open the **Pokémon Agents** panel (command `Pokémon Agents: Show Lab`). Sessions found in
the open workspace appear on their own.

| Action | How |
| --- | --- |
| Zoom | Mouse wheel, or the `−` `+` buttons |
| Pan | Drag the lab |
| Fit the lab | Double-click the floor, or the `⤢` button |
| Start a new agent | The `+` button of the team panel: pick its Pokémon (or `Automatic`), a terminal opens running your agent command |
| Show an agent's terminal | Double-click its Pokémon or its row, for agents started with `+` |
| Select and follow an agent | Click its Pokémon or its row in the team panel |
| Clear the selection | Escape, or click the empty floor |
| Change species, shiny, nickname | Buttons of the details card |
| Open a touched file | Click it in the details card |
| Open the Pokédex | The `Dex` button |
| Go down to the basement | Click the hatch in the floor, or the `▼` button (it shows how many tasks run) |
| Back up to the lab | Click the ladder, or the `▼` button again |
| Turn sound on or off | The ♪ button |
| Change a setting | The ⚙ button opens every setting; changes apply at once |
| Edit the layout | The `✎` button opens the editor; `Done` saves, `Cancel` drops the changes |
| Move a piece | Drag it while editing |
| Turn or remove a piece | Click it, then `F` or `Delete` (or the `Flip` and `Remove` buttons) |
| Add a piece or paint the floor | Pick it in the editor, then click or drag on the lab; Escape drops it |
| Share a layout | `Export` and `Import` in the editor; `Reset` goes back to the lab as it ships |

The species picker searches English and French names and Pokédex numbers, filters by
generation and type, and previews the walk cycle before you apply it.

The `+` button opens a terminal in the first workspace folder and types the command of
`pokemonAgents.launchCommand` in it; the first time, it asks for that command and saves it
in your user settings. The first session that starts in that folder within a few minutes
gets the Pokémon you picked, and double-clicking it brings its terminal back.

While editing, blocked tiles show in red and tiles out of reach of the door are darkened;
`Done` stays disabled until every activity has a workstation in reach.

## Settings

Every setting can be changed from the lab's ⚙ panel or the settings editor; both stay in sync.
Extra session folders and species by agent type open the settings editor.

The agent command runs in a shell, so it is a machine setting: it is read from your user
settings only, a workspace (a repository you cloned) cannot set it, and the ⚙ panel shows it
without letting the lab change it. Edit it in the settings editor.

| Setting | Default | Description |
| --- | --- | --- |
| `pokemonAgents.scope` | `workspace` | Sessions of the open workspace, or every session on this machine |
| `pokemonAgents.sessionRoots` | `[]` | Extra transcript folders, laid out as `<root>/<project>/<session>.jsonl` |
| `pokemonAgents.activeMinutes` | `20` | Hide sessions idle for longer |
| `pokemonAgents.launchCommand` | `""` | Command the `+` button runs in a new terminal to start an agent; user settings only |
| `pokemonAgents.spawnEffect` | `split` | `split`, `ball` or `none` |
| `pokemonAgents.speciesMode` | `family` | Sub-agent species: `family`, `random` or `parent` |
| `pokemonAgents.speciesByAgentType` | `{}` | For example `{ "orchestrator": "Pikachu", "Explore": "Abra", "Plan": 65 }` |
| `pokemonAgents.generations` | `[]` | Generations (1 to 4) the automatic picks come from, for example `[1]`; every one when empty |
| `pokemonAgents.types` | `[]` | Types the automatic picks come from, for example `["fire", "dragon"]` for fire or dragon Pokémon; every one when empty |
| `pokemonAgents.shinyRate` | `32` | One agent in this many is shiny, `0` for never |
| `pokemonAgents.evolution` | `true` | Levels and evolution; when off, orchestrators appear fully evolved |
| `pokemonAgents.showNames` | `true` | Orchestrator names under their Pokémon |
| `pokemonAgents.showBubbles` | `true` | Activity bubbles |
| `pokemonAgents.showTeamLinks` | `true` | Links between an agent and its sub-agents on hover or selection |
| `pokemonAgents.sound` | `false` | Short original chiptune sound effects (also the ♪ button of the lab) |
| `pokemonAgents.reducedMotion` | `false` | No spawn effects, sparks, wandering or bobbing (the system preference is followed too) |
| `pokemonAgents.timeOfDay` | `clock` | `clock`, `day` or `night` |
| `pokemonAgents.weather` | `true` | Weather in the windows follows the workload: rain while errors pile up, sunshine after green tests, a sandstorm during big searches |
| `pokemonAgents.speciesNames` | `auto` | `auto`, `english` or `french` |

Commands: `Show Lab`, `Clear Sprite Cache`, `Reset Customizations`, `Reset Pokédex`, `Reset Lab Layout`,
`Install Agent CLI Hooks`, `Remove Agent CLI Hooks`.

## Precise tracking with agent CLI hooks (opt-in)

By default the lab reads transcripts only, and guesses two things from timing: a tool call that
stalls for a few seconds *may* be a permission prompt (`Waiting?`), and a turn without a clear end
is called idle after a long silence. If your agent CLI supports command hooks in its `settings.json`,
the lab can know these exactly.

`Pokémon Agents: Install Agent CLI Hooks` asks before it changes anything. It:

1. Finds the `settings.json` next to each detected `projects` folder (`~/.<agent>/settings.json`)
   and lets you pick one when there are several. A file that is not valid JSON, or whose `hooks`
   do not have the documented shape, is refused and left as it is.
2. Shows a confirmation naming the file, the events and the folder written to.
3. Copies the hook script into the extension's global storage
   (`<global storage>/hooks/pokemon-agents-hook.cjs`), so updating the extension does not move it.
4. Backs up the file as `settings.json.bak-<time>` next to it, then adds one hook entry per event
   (`Notification`, `Stop`, `SubagentStop`, `UserPromptSubmit`, `SessionEnd`) running
   `node "<script>" "<spool>"`. Every other key and hook is kept. The file is written through a
   temporary file renamed over it.

The script reads the event the CLI gives it and appends one short JSON line (event name, session
id, time, notification text, sub-agent id) to `<global storage>/hooks/spool/<session>.jsonl`.
Nothing else from the event is kept. It prints nothing, always exits with success and gives up
after two seconds, so it cannot block or break the CLI. It needs `node` on the `PATH` of the CLI.
Tool events are not hooked: they fire on every tool call, and the transcript already shows them.

With hooks, a permission prompt shows the agent waiting for you at once, a prompt you submit wakes
it, the end of a turn makes it idle at that moment and a finished sub-agent leaves right away.
Spool files untouched for a day are deleted. Without hooks, everything works as before.

The events reach the lab through a folder rather than a local server: no port is opened, there is
nothing to authenticate, and the hook never waits for the editor.

To undo it, run `Pokémon Agents: Remove Agent CLI Hooks`. It removes only the entries running
`pokemon-agents-hook.cjs` (and lists left empty by that), after another backup. You can also restore
a `settings.json.bak-<time>` copy by hand.

## Development

```sh
npm install
npm run check     # typecheck
npm test          # unit tests (node:test)
npm run build     # bundle into dist/
npm run preview   # browser harness at http://localhost:8777/dev/
npm run package   # build a .vsix
```

The browser harness replays a scripted team session through the real parser. URL
parameters mirror the settings: `effect=ball`, `mode=random`, `shiny=1`, `names=0`,
`bubbles=0`, `links=0`, `sound=1`, `evolution=0`, `reduced`, `time=night`, `weather=0`, `lang=fr`,
`type=Explore:Abra`, `gen=1`, `types=fire`, plus `hour=21` to force the clock, `sky=rain` (or `sun`,
`sand`, `clear`) to force the weather, `at=40` to start the session
40 seconds in, `basement` to open the basement view and `sheet` to show the bitmap font and
icons. From about 32 seconds in, the session leaves a dev server, a monitor and a failing
audit running in the basement (`at=45&basement` shows the three running, `at=55&basement` the failed
audit). The `+` button logs the terminal
it would open in the console, then a new session walks in a few seconds later.

The roster is generated with `node scripts/build-roster.mjs <generation...>` from the
PokeAPI data and the Sprite Collab tracker. It also rewrites `CREDITS.md`.

## Legal

Unofficial fan project, not affiliated with or endorsed by Nintendo, Creatures Inc.,
GAME FREAK inc. or The Pokémon Company. Pokémon and Pokémon character names are
trademarks of their respective owners.

No Pokémon artwork is stored in this repository. Sprites are downloaded at runtime from
the [PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) community project and
remain under its license (CC BY-NC 4.0). Every sprite artist is credited in
[CREDITS.md](CREDITS.md). The lab scenery is original procedural pixel art. Source code is
MIT licensed.
