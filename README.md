<h1 align="center">Poke Agents</h1>

<p align="center">
  <b>🇬🇧 English</b> · <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/README.fr.md">🇫🇷 Français</a> · <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/README.es.md">🇪🇸 Español</a> · <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/README.de.md">🇩🇪 Deutsch</a> · <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/README.pt-BR.md">🇧🇷 Português</a> · <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/README.ja.md">🇯🇵 日本語</a> · <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/README.ko.md">🇰🇷 한국어</a> · <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  Your coding agents, as pixel Pokémon working in a little lab inside VS Code.
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-join%20the%20lab-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="Eevee and its evolutions splitting into sub-agents and walking from workstation to workstation" width="860">
</p>

Here is a taste of the roster:

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/docs/pokedex/gen-1.md"><img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/pokedex/0133.gif" alt="Eevee"></a>
  <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/docs/pokedex/gen-1.md"><img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/pokedex/0006.gif" alt="Charizard"></a>
  <a href="https://github.com/LeonardLeroy/poke-agents/blob/main/docs/pokedex/gen-6.md"><img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/pokedex/0716.gif" alt="Xerneas"></a>
</p>

See all 1025 Pokémon:

- [Generation 1: Kanto](docs/pokedex/gen-1.md)
- [Generation 2: Johto](docs/pokedex/gen-2.md)
- [Generation 3: Hoenn](docs/pokedex/gen-3.md)
- [Generation 4: Sinnoh](docs/pokedex/gen-4.md)
- [Generation 5: Unova](docs/pokedex/gen-5.md)
- [Generation 6: Kalos](docs/pokedex/gen-6.md)
- [Generation 7: Alola](docs/pokedex/gen-7.md)
- [Generation 8: Galar](docs/pokedex/gen-8.md)
- [Generation 9: Paldea](docs/pokedex/gen-9.md)

Every agent session becomes a Pokémon. When it delegates, it splits into sub-agents that walk
to the bookshelves to read, the desks to write, the server racks to run commands. You see who
does what, and who waits for you, at a glance.

**Watch it live.** The **Watch live** button opens a tab beside your code that follows the agent as it works: the files it reads, its edits as diffs, its commands in a terminal with their output, its web searches with their results and the pages it reads.

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="The live view following an agent: a web search, a file edit shown as a diff, then a failing test run in a terminal" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="The forest camp" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="The beach" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="The cave" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="The snowy lodge" width="200">
</p>

## Install

1. Install **Poke Agents** from the
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents),
   the Extensions view (search `poke agents`), or:
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. Open the **Poke Agents** tab in the bottom panel, next to Terminal (or run
   `Poke Agents: Show Lab` from the command palette).
3. Start an agent in this workspace. It walks in.

Windows, macOS, Linux, Cursor and VSCodium: see the [install guide](docs/INSTALL.md).

## Works with

Any agent CLI that keeps JSONL transcripts in `~/.<tool>/projects`, whether you run it in a
terminal, in its editor side panel or in its desktop app: they all write the same files. Other
folders can be added with `pokeAgents.sessionRoots`.

Coming next, help welcome: [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89),
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90),
[Copilot agent mode](https://github.com/LeonardLeroy/poke-agents/issues/91),
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92).

## Features

Each piece of furniture is a workstation: the **library** to read, **desks** to write, the
**server racks** to run commands, the **map table** to search, the **radio** to browse the web,
the **workbench** for other tools, the **help desk** when an agent waits for you, the
**teleporter** to delegate and the **cushions** to sleep.

**Click a Pokémon** to follow it: its task, todo list, files touched, recent actions, tokens, model and branch.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="Details card of a selected agent">

**A living lab.** Day and night follow your clock, lamps glow after dark, rain falls while errors pile up and the sun comes out after green tests.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="The lab by day, sub-agents at work">

**A basement for background work.** Dev servers, monitors and long commands run on machines downstairs, with who started them.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="The basement with background tasks">

**1025 species, levels and a Pokédex.** Pick any species, Alolan, Galarian, Hisuian or Paldean form, shiny or nickname per agent. Sub-agents come from the same evolution family, and Pokémon level up and evolve as they work.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="The species picker">

**Rearrange the lab.** Move, turn, add or remove furniture, paint the floor, share layouts as JSON.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="The layout editor">

**Every setting one click away.** The ⚙ panel changes spawn effects, generations, types, lighting, weather, language (English, French, Spanish or Korean) and more, live.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="The settings panel">

Also: **session statistics** you can export, a **+** button to
launch a new agent in a terminal, activity bubbles, held items
and opt-in CLI hooks for exact "waiting for you" alerts.
Everything is in the [usage guide](docs/USAGE.md).

## Scenes

Not a lab person? Open the layout editor (✎) and pick another **Scene** to move the team to a
forest camp, a beach, a cave or a snowy lodge. Every scene keeps all the workstations and has its
own saved layout. The lab also follows the real season, or the one you pick right below the scene.

**Forest camp**: campfire, tent, firs and sleeping bags.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="The forest camp">

**Beach**: tiki torch, palms, parasol and towels.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="The beach">

**Cave**: lanterns and glowing crystals.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="The cave">

**Snowy lodge**: fireplace and snowy firs.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="The snowy lodge">

## Help

Something looks wrong? The [troubleshooting guide](docs/TROUBLESHOOTING.md) lists the known
problems and their fixes. Nothing there? Ask on the [Discord](https://discord.gg/rjkrThThhT).

## Community

Join the [Poke Agents Discord](https://discord.gg/rjkrThThhT) to show your lab, share your shinies,
ask for help or suggest ideas. English and French are both welcome.

The sprites live in a companion repository,
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites): a weekly mirror of
PMD Sprite Collab that keeps the lab working even if the original source goes away.

## Contributing

Ideas, bugs and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the
[good first issues](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue).
All nine generations are in; the [issues](https://github.com/LeonardLeroy/poke-agents/issues) list
what comes next.

Thanks to everyone who helped build the lab:

<a href="https://github.com/LeonardLeroy/poke-agents/graphs/contributors"><img src="https://contrib.rocks/image?repo=LeonardLeroy/poke-agents" alt="Contributors"></a>

## Legal

Unofficial fan project, not affiliated with or endorsed by Nintendo, Creatures Inc.,
GAME FREAK inc. or The Pokémon Company. Pokémon and Pokémon character names are trademarks of
their respective owners.

No Pokémon artwork is stored in this repository. Sprites come from the
[PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) community project and remain
under its license (CC BY-NC 4.0), so this extension is and stays free. They are downloaded at
runtime from [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites), a mirror
synced every week, with Sprite Collab itself as fallback. Every sprite artist is
credited in [CREDITS.md](CREDITS.md). The lab scenery is original pixel art.
Source code is MIT licensed.
