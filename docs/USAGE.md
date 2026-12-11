# Using Poke Agents

Back to the [README](../README.md).

## Using the lab

Open the **Poke Agents** tab in the bottom panel, next to Terminal (or run `Poke Agents: Show Lab`);
drag the tab to a side bar if you prefer, or press `⧉` to open the lab as an editor tab, beside your
files; `⧉` again, or closing the tab, brings it back to the panel. Sessions found in
the open workspace appear on their own.

The lab, the extension messages and the Pokémon names are in English, French or Spanish:
`pokeAgents.language` (⚙, Display) switches them at once. `auto` follows the VS Code display
language. The VS Code settings editor and command titles always follow VS Code itself.

| Action | How |
| --- | --- |
| Zoom | Mouse wheel, or the `−` `+` buttons |
| Pan | Drag the lab |
| Fit the lab | Double-click the floor, or the `⤢` button |
| Start a new agent | The `+` button of the team panel: pick its Pokémon (or `Automatic`), a terminal opens running your agent command |
| Show an agent's terminal | Double-click its Pokémon or its row, for agents started with `+` |
| Select and follow an agent | Click its Pokémon or its row in the team panel |
| Clear the selection | Escape, or click the empty floor |
| Change species, form, shiny, nickname | Buttons of the details card |
| Open a touched file | Click it in the details card |
| Watch an agent live | `Watch live` in the details card; see below |
| Open the Pokédex | The `Dex` button |
| See session statistics | The `Σ` button: tool calls, time per activity, tokens, errors and sub-agents per session, the selected agent's first; `Export JSON` saves them |
| Go down to the basement | Click the hatch in the floor, or the `▼` button (it shows how many tasks run) |
| Back up to the lab | Click the ladder, or the `▼` button again |
| Change a setting | The ⚙ button opens every setting; changes apply at once. The command, extra session folders and species by agent type open an input box |
| Download sprites, clear the cache, reset or install hooks | The Tools section at the bottom of ⚙ |
| Edit the layout | The `✎` button opens the editor; `Done` saves, `Cancel` drops the changes |
| Move a piece | Drag it while editing |
| Turn or remove a piece | Click it, then `F` or `Delete` (or the `Flip` and `Remove` buttons) |
| Add a piece or paint the floor | Pick it in the editor, then click or drag on the lab; Escape drops it |
| Share a layout | `Export` and `Import` in the editor; `Reset` goes back to the lab as it ships |

The species picker searches English, French and Spanish names and Pokédex numbers, filters by
generation and type, and previews the walk cycle before you apply it.

The Pokédex counts every species of each generation, and the ones not drawn yet in PMD
Sprite Collab show as a dim `?` tile, counted on their generation chip (`Gen V · 3/156 · 15?`).
A sprite still unfinished there shows as soon as it walks and idles.

Agents earn experience as they work: one point per tool call, five per finished todo, ten per finished
sub-agent; level `n` needs `(n − 1)² / 2` points (about 110 for level 16, 610 for 36). Pokémon evolve at their level from the games (Charmeleon at 16,
Charizard at 36); a stone, trade or friendship evolution happens at level 20, or 16 levels after the previous one.
A Pokémon you pick (in the details card, for new sessions or by agent type) evolves the same way from the picked stage; picked at a level past its evolutions, it grows one stage per level gained since. A regional form stays as picked.
**Stop evolving** in the details card keeps a Pokémon at its stage while it keeps levelling up; click it again to let it evolve.

An orchestrator running 3 or more sub-agents at once gets a mega boost: a burst of
crystal shards, then an aura in its type color until the team shrinks.
An orchestrator whose context window fills grows into a giant, up to three times its size,
with a red cloud around it as the warning; it shrinks back when the window clears.

The `+` button opens a terminal in the first workspace folder and types the command of
`pokeAgents.launchCommand` in it; the first time, it asks for that command and saves it
in your user settings. The first session that starts in that folder within a few minutes
gets the Pokémon you picked, and double-clicking it brings its terminal back.

While editing, blocked tiles show in red and tiles out of reach of the door are darkened;
`Done` stays disabled until every activity has a workstation in reach.

### Scenes

The **Scene** picker at the top of the layout editor (✎) turns the lab into a forest camp, a
beach, a cave or a snowy lodge, straight away. Every scene has the same workstations, drawn its own way: a
campfire, a tent and sleeping bags in the forest, a tiki torch, a palm and a parasol on
the beach, lanterns and crystals in the cave, a fireplace and snowy firs in the lodge.
Weather and night work everywhere; the cave has no sky and stays dim, lit by its lanterns.

Each scene keeps its own layout: what you save in the editor belongs to the scene shown,
and `Reset Lab Layout` and `Import` act on that scene only. Layouts saved before scenes
existed stay with the lab. Grass, sand and rock join the floors you can paint anywhere.

### Seasons

The lab follows the real season by default (northern hemisphere): blossom petals drift past the windows and
the plants flower in spring, leaves fall and turn red in autumn, snow falls and frost creeps onto the glass in
winter, and the rug collects petals or leaves. The **Season** picker under the scene picker in the layout
editor (✎) sets one by hand, for every scene; **Follows the calendar** goes back to the real one.

### Accessibility

In the team panel, Tab reaches the agent list, Up and Down move between agents, Enter or
Space selects one and Escape clears the selection. Escape closes any open panel and gives
the focus back to the button that opened it. Screen readers hear, at most every few
seconds, when an agent waits for you (with its question), when a session or sub-agent
finishes and when a sub-agent appears; the lab itself reads as a short summary such as
"Lab with 3 agents: 1 waiting". Reduced motion (the setting or the system preference)
also stills the furniture animations.

## Live view

`Watch live` opens a tab beside the editor that follows one agent as it works. Its steps are
listed on the left, newest last; the right side shows the step in full:

| Step | Shown as |
| --- | --- |
| Read a file | The lines read, numbered and colored; double-click a line to open the file there |
| Edit or write a file | The change as a diff, old lines in red and new ones in green |
| Run a command | A terminal with the command, its output in color and its errors; background commands point to the basement |
| Search the web | The query, then the results as links |
| Read a web page | The address and what was read from the page |
| Search the code | The matches |
| Plan, delegate, use another tool | The todo list, the sub-agent's brief and report, the tool's input and result |

The view follows the newest step. Click a step to keep it on screen; `Back to live`, Escape or End
follows again, and the arrow keys move between steps. The tab fills from the end of the current
session when it opens, then updates as the agent works. Watching another agent reuses the tab.

## Settings

Every setting can be changed from the lab's ⚙ panel or the settings editor; both stay in sync.
The agent command, extra session folders and species by agent type have an `Edit…` button that
opens an input box.

The agent command runs in a shell, so it is a machine setting: it is read from your user
settings only, and a workspace (a repository you cloned) cannot set it. What you type in its
input box is saved in your user settings; the lab page itself can never write it.

| Setting | Default | Description |
| --- | --- | --- |
| `pokeAgents.scope` | `workspace` | Sessions of the open workspace, or every session on this machine |
| `pokeAgents.sessionRoots` | `[]` | Extra transcript folders, laid out as `<root>/<project>/<session>.jsonl` |
| `pokeAgents.activeMinutes` | `20` | Hide sessions idle for longer; a session whose agent is still at work stays however long it is silent, up to 6 hours without a line (then its agent is taken for killed). `0`: never (**Never** in the ⚙ menu) |
| `pokeAgents.showToolSessions` | `false` | Also show the sessions other tools run in the background without you, such as a plugin's memory agent or a script calling the agent SDK; told apart by their transcripts, whose turns come from a program |
| `pokeAgents.notifyWaiting` | `true` | A notification with the agent and its question when it waits for you, unless the lab is in view; `Show` selects it in the lab, `Terminal` brings back the terminal of agents started with `+`. Guessed waits (no hooks) are notified after about a minute |
| `pokeAgents.launchCommand` | `""` | Command the `+` button runs in a new terminal to start an agent; user settings only |
| `pokeAgents.spawnEffect` | `split` | `split`, `ball` or `none` |
| `pokeAgents.defaultPokemon` | `{}` | Pokémon of every new session, picked with `Choose…` in the ⚙ panel (species, form, shiny); `Random` or `{}` for a random one per session. By hand: `{ "species": "Pikachu" }`. Agents customized in the lab and `speciesByAgentType` keep priority |
| `pokeAgents.speciesMode` | `family` | Sub-agent species: `family`, `random` or `parent` |
| `pokeAgents.speciesByAgentType` | `{}` | For example `{ "orchestrator": "Pikachu", "Explore": "Abra", "Plan": 65 }` |
| `pokeAgents.generations` | `[]` | Generations (1 to 9) the automatic picks come from, for example `[1]`; every one when empty |
| `pokeAgents.types` | `[]` | Types the automatic picks come from, for example `["fire", "dragon"]` for fire or dragon Pokémon; every one when empty |
| `pokeAgents.shinyRate` | `32` | One agent in this many is shiny, `0` for never |
| `pokeAgents.evolution` | `true` | Levels and evolution; when off, orchestrators appear fully evolved |
| `pokeAgents.showNames` | `true` | Orchestrator names under their Pokémon |
| `pokeAgents.showBubbles` | `true` | Activity bubbles |
| `pokeAgents.showTeamLinks` | `true` | Links between an agent and its sub-agents on hover or selection |
| `pokeAgents.reducedMotion` | `false` | No spawn effects, sparks, wandering or bobbing (the system preference is followed too) |
| `pokeAgents.timeOfDay` | `clock` | `clock`, `day` or `night` |
| `pokeAgents.weather` | `true` | Weather in the windows follows the workload: rain while errors pile up, sunshine after green tests, a sandstorm during big searches |
| `pokeAgents.language` | `auto` | `auto`, `english`, `french` or `spanish` |
| `pokeAgents.frameRate` | `30` | Frames per second of the lab animation, `30` or `60`; the lab draws nothing while hidden |

Commands: `Show Lab`, `Open Lab in Editor`, `Download Sprites for Offline Use`, `Clear Sprite Cache`, `Reset Customizations`,
`Reset Pokédex`, `Reset Lab Layout`, `Install Agent CLI Hooks`, `Remove Agent CLI Hooks`.

## Offline use

Sprites download the first time a Pokémon shows up and stay in the extension storage. They come from
the [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites) mirror, or from PMD Sprite
Collab when the mirror is unreachable or does not have a sprite yet. To work without a
network, run **Poke Agents: Download Sprites for Offline Use** and pick a generation or all of them: every
sprite (normal, shiny and regional forms) is fetched with a cancellable progress, and sprites already on disk
are skipped. Once done, the lab needs no network at all. Run the command again to retry sprites that failed.

When a sprite changes in Sprite Collab, the next release of the extension knows it and downloads that sprite
again the next time it shows up; offline, the copy on disk keeps working.

**Poke Agents: Clear Sprite Cache** shows the space the cache takes and asks before deleting it.

## Precise tracking with agent CLI hooks (opt-in)

By default the lab reads transcripts only, and guesses two things from timing: a tool call that
stalls *may* be a permission prompt (`Waiting?`), and a turn ends when the transcript shows its
last answer, so a CLI killed mid-turn leaves its Pokémon thinking until it falls asleep, 6 hours later. The prompt guess waits a few seconds for edits, but a minute and a half for
commands, web fetches and MCP tools, which often run long; it is skipped for a command given its
own timeout, and when the session's permission mode cannot prompt (`bypassPermissions`, `dontAsk`,
`auto`, and edits under `acceptEdits`). If your agent CLI supports command hooks in its `settings.json`,
the lab can know these exactly.

`Poke Agents: Install Agent CLI Hooks` asks before it changes anything. It:

1. Finds the `settings.json` next to each detected `projects` folder (`~/.<agent>/settings.json`)
   and lets you pick one when there are several. A file that is not valid JSON, or whose `hooks`
   do not have the documented shape, is refused and left as it is.
2. Shows a confirmation naming the file, the events and the folder written to.
3. Copies the hook script into the extension's global storage
   (`<global storage>/hooks/poke-agents-hook.cjs`), so updating the extension does not move it.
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

To undo it, run `Poke Agents: Remove Agent CLI Hooks`. It removes only the entries running
`poke-agents-hook.cjs` (and lists left empty by that), after another backup. You can also restore
a `settings.json.bak-<time>` copy by hand.
