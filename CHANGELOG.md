# Changelog

## 1.15.0

- Two decorations for the season in the layout editor (✎): a **Christmas tree** with baubles, a star and a blinking garland, and a brick **fireplace** with stockings and a burning fire. Both light the room around them.
- **Wall decorations**: a poster, a framed painting and a wall shelf hang on the wall. Click anywhere in the room to put one up; it stays clear of the windows, the door, the clock and the whiteboard, and tall furniture stands in front of it.

## 1.14.0

- Six new decorations in the layout editor (✎): a cactus, a stack of books, a beanbag, an easel with a painting, a guitar and a pedestal fan whose blades turn. Every scene paints them in its own colors.
- A big team no longer covers the lab with name tags: a sub-agent shows its name and level only under the mouse or when it is picked. Orchestrators keep theirs, and the team links still show who works with whom.
- The Brazilian Portuguese README reads better thanks to a contributor, and a contributors page thanks everyone who helps.

## 1.13.1

- On the Marketplace page, the language selector, the license badge and the Pokédex sprites lead to their pages again.

## 1.13.0

- The interface comes in Korean: pick **Korean** in **Language** (or leave it on the VS Code language). Pokémon names stay in English. Thanks to the contributor who translated it.
- Text drawn in the lab (name tags, hover cards, basement and furniture labels) no longer turns letters its pixel font lacks into `?`: Korean, Japanese, Chinese and letters such as `ñ` or `ß` are drawn from the system font, still pixel crisp.
- A **Pokédex** lists every Pokémon Poke Agents can show, one page per generation: animated sprites front and side, normal and shiny, regional forms and the artists who drew them. The README opens with a short excerpt.
- The Spanish, Chinese and Korean READMEs read better thanks to contributors, and the LICENSE file is plain MIT again, so GitHub shows it as such.

## 1.12.2

- The lab stays framed when its view is resized. Widening the secondary side bar, a panel or the editor tab used to leave the lab small in a corner until the fit button; it now fits the new size and stays centered. A zoomed-in view keeps its zoom.

## 1.12.1

- Sub-agents run in the background no longer stay in the lab after they finish. In a session that continues an earlier one (after a compaction), each of them showed up twice, the copy stuck thinking at level 1 for ten minutes; they are one Pokémon again, with the level of their work, and leave as soon as their parent hears they are done.
- **Watch live** on a new agent no longer names the agent watched before while it waits for the first step.

## 1.12.0

- **Open the lab in an editor tab**: the new ⧉ button in the lab toolbar (or **Poke Agents: Open Lab in Editor**) moves the lab beside your files, where it can be split, dragged between editor groups or made full screen. The bottom panel shows where it went, with a button to bring it back; ⧉ again or closing the tab brings it back too.
- A session whose agent was killed in the middle of a turn (terminal closed, process ended) no longer thinks forever: after 6 hours without a line, its Pokémon falls asleep and the session can leave the lab like any idle one.
- The README now comes in French and Spanish, with a language selector at the top, and the guides were brought up to date.

## 1.11.0

- No time limit ends a Pokémon's work: a session whose turn still runs stays in the lab, and a sub-agent its parent still waits for stays, however long they think without a word.
- **Hide idle sessions after** is a menu: 5, 10, 20, 30 or 60 minutes, **Never**, or a custom number. With Never, sessions stay in the lab once there; a reload brings back those of the last 20 minutes.

## 1.10.2

- A Pokémon whose agent thinks for a long time stays thinking: after 90 seconds without a new line in the transcript, it used to turn idle, then fall asleep, while the agent was still working. Only the end of the turn changes its state now.

## 1.10.1

- A Pokémon picked by hand (in the details card, for new sessions or by agent type) evolves like the others, from the picked stage: a picked Shinx becomes Luxio at 15. Picked at a level past its evolutions, it grows one stage per level gained since. **Stop evolving** still keeps it as it is, and a regional form stays as picked.

## 1.10.0

- Sessions that other tools run in the background without you, such as a memory plugin's observer or a script calling the agent SDK, no longer show up as Pokémon that think for a second, then idle and keep coming back. A session counts as yours once a person sends it a turn.
- **Sessions other tools run** (⚙, Sessions) shows them again, for those who watch their own SDK agents.

## 1.9.0

- **Pokémon of new sessions**: a new setting picks the Pokémon every new session gets. Use `Choose…` in the ⚙ panel to pick its species, form and shiny with the species picker, and `Random` to go back to a random Pokémon per session, the default. Sub-agents follow the sub-agent species setting from it, and agents you customized in the lab keep their own choice.
- The live view shows the agent's current Pokémon: a new species, shiny, nickname, evolution or level shows in its header as soon as the lab shows it.

## 1.8.0

- **Watch live**: a new button in the details card opens a tab beside the editor that follows the agent as it works. It shows the files it reads, its edits as diffs, its commands in a terminal with their output, its web searches with their results and the pages it reads, along with its plans and sub-agents. See the [usage guide](docs/USAGE.md#live-view).

## 1.7.5

- A resumed session that leaves the lab while idle comes back with the level of the whole conversation on its next message, not only the experience of its current transcript.

## 1.7.4

- Finished background tasks leave the basement: those ending while the agent is busy were missed, and so were tasks of the earlier transcripts a resumed session continues, which ended with the process that started them.
- A [troubleshooting guide](docs/TROUBLESHOOTING.md) lists known problems, their fixes, and where to ask when none helps.

## 1.7.3

- A Pokémon whose agent seems to wait for an approval ("Waiting?") walks to the help desk instead of staying at its tool station.
- The CLI hooks work for an agent CLI running inside WSL: the hook command uses the distro's paths and its `node`.

## 1.7.2

- A resumed session keeps its level after a reload: the lab now reads every earlier transcript it continues, not only the recent ones, so the Pokémon shows the experience of the whole conversation.
- It also keeps the choices made in the lab (species, shiny, nickname, stop evolving), even those made before it was resumed.

## 1.7.1

- The species list keeps the English name first, with the name in your language in small beside it when it differs.

## 1.7.0

- Every setting is edited from the ⚙ panel: the agent command, extra session folders and species by agent type open an input box instead of the VS Code settings editor, and the All settings button is gone.
- A **Tools** section in ⚙ downloads sprites for offline use, clears the sprite cache, resets customizations, the Pokédex or the layout, and installs or removes the CLI hooks.
- The species picker shows the name in your language, with the English one beside it only when it differs.
- Sound effects are removed, along with the `pokeAgents.sound` setting.

## 1.6.0

- **Language** in the settings (⚙, Display) switches the lab, the extension messages and the Pokémon names between English, French and Spanish at once. `auto` follows the VS Code display language. It replaces `pokeAgents.speciesNames`: pick your language again if you had set it.
- Spanish joins English and French everywhere, Pokémon names included.
- The ♪ button is gone from the toolbar: sound effects stay in the settings.

## 1.5.0

- Pokémon evolve at their level from the games instead of levels 6 and 12: Charmeleon at 16, Charizard at 36, Dragonite at 55. Stone, trade and friendship evolutions happen at level 20, or 16 levels after the previous one.
- A softer experience curve: level 16 takes about 110 tool calls, level 36 about 610.
- **Stop evolving** in the details card keeps a Pokémon at its stage while it keeps levelling up.

## 1.4.1

- Pokémon already downloaded show at once again: since 1.4.0 they waited for their refresh behind a spinning Poké Ball. The refresh now runs in the background and is used from the next time.

## 1.4.0

- Jellicent, Sirfetch'd, Milcery, Stonjourner, Copperajah, Arctovish, Tarountula, Toedscool, Orthworm and Pecharunt join the lab with their unfinished PMD Sprite Collab sprite, which already walks and idles, along with about forty more shinies. 47 species are still waiting for a sprite.
- Sprites redrawn in Sprite Collab are downloaded again: the extension knows when each sprite last changed and refreshes the copy on disk, which keeps working offline.

## 1.3.0

- Seasons: blossoms in spring, autumn leaves, winter snow and frost on the windows, petals or leaves on the rug. The lab follows the calendar, or the season picked in the layout editor (✎), right below the scene.
- Falinks, Gimmighoul, Ting-Lu and Miraidon join the lab, drawn from a complete form while their base sprite is not done: 57 species are still waiting for a sprite.

## 1.2.0

- Sprites come from [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites), a mirror of PMD Sprite Collab synced every week, with Sprite Collab itself as fallback: the lab keeps working if either source goes away.
- A resumed conversation keeps its Pokémon. It used to show up as a second one, while the original stayed idle.

## 1.1.0

- New icon: a detailed pixel art Poké Ball.
- The Pokédex counts all 1025 species. Species without a sprite yet show as a `?` tile, and each generation chip tells how many are missing.
- Long running commands, web fetches and MCP tools no longer show "needs approval" while they simply run. Permission modes that never ask are respected.
- The timeline and its time button are gone; session statistics stay.
- Community: join the [Poke Agents Discord](https://discord.gg/rjkrThThhT). The Marketplace Q&A link opens it.

## 1.0.1

- The scene is picked at the top of the layout editor (✎) and switches the lab straight away. The `pokeAgents.biome` setting is gone.

## 1.0.0 · Generation IX

Every generation is in: the roster is complete.

- 1025 species. Paradox Pokémon are as rare as legendaries. A few Generation IX species have no sprite yet: they are skipped until they get one.
- Paldean forms: Wooper and the three Tauros breeds.
- Scenes: the lab, a forest camp, a beach, a cave or a snowy lodge (setting `biome`), each with its own saved layout.
- End-to-end tests run the extension in a real VS Code on every pull request.

## 0.9.0 · Generation VIII

- 905 species. A few Generation VIII species have no sprite yet: they are skipped until they get one.
- Galarian and Hisuian forms join the Alolan ones in the picker.
- Offline use: **Download Sprites for Offline Use** fetches one generation or all of them; **Clear Sprite Cache** shows the cache size first.
- Frame rate setting: 30 or 60 fps.

## 0.8.0 · Generation VII

- 809 species. Ultra Beasts are as rare as legendaries. A few Generation VII species have no sprite yet: they are skipped until they get one.
- Alolan forms: pick the regional form of a species in the picker.
- The interface follows the editor language: English or French.

## 0.7.0 · Generation VI

- 721 species. Sylveon joins the Eevee family.
- Mega boost: an orchestrator running 3 or more sub-agents at once bursts into crystal shards and keeps an aura until its team shrinks.
- Accessibility: reduced motion freezes every animation, a screen reader hears waits, finished agents and new sub-agents, arrow keys move through the team, dialogs give focus back when they close.

## 0.6.0 · Generation V

- 649 species. A few Generation V species have no sprite yet: they are skipped until they get one.
- A timeline of tool calls per agent, sub-agents nested under their parent (`Time` button).
- Session statistics: tool calls, time per activity, tokens, errors and sub-agents, exportable as JSON (`Σ` button).

## 0.5.1

- A notification when an agent waits for you, with buttons to show it in the lab or open its terminal (setting `notifyWaiting`).
- The lab stops animating while its view is hidden.

## 0.5.0 · Generation IV

- 493 species.
- The + button launches a new agent in a terminal; double-click a Pokémon to bring its terminal back.
- Opt-in agent CLI hooks for exact "waiting for you" and end-of-turn states.
- A basement where background commands and monitors run.
- Every setting from the ⚙ panel of the lab.
- Renamed to Poke Agents.

## 0.4.0 · Generation III

- 386 species, chiptune sound effects, weather that follows the work, a layout editor.

## 0.3.0 · Generation II

- 251 species, babies for nested sub-agents, day and night lighting, held items.

## 0.2.0 · Generation I

- Levels and evolution, a Pokédex, type affinities.

## 0.1.0 · Foundation

- The lab, one Pokémon per agent, sub-agents that split off and walk to their workstations.
