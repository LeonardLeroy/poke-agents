# Troubleshooting

Known problems, what causes them and how to fix them. Check your version first
(Extensions view, Poke Agents): many fixes below only need an update. Nothing helps?
[Ask on the Discord](#still-stuck).

- [Nothing shows up](#nothing-shows-up)
- ["Waiting?" while a command is just running long](#waiting-while-a-command-is-just-running-long)
- [The hooks do not seem to work](#the-hooks-do-not-seem-to-work)
- [A Remote window behaves like an older version](#a-remote-window-behaves-like-an-older-version)
- [A Pokémon lost its level or its species after a reload](#a-pokémon-lost-its-level-or-its-species-after-a-reload)
- [Pokémon named after a plugin keep appearing](#pokémon-named-after-a-plugin-keep-appearing)
- [Grey placeholders instead of Pokémon](#grey-placeholders-instead-of-pokémon)
- [Part of the interface stays in another language](#part-of-the-interface-stays-in-another-language)
- [Still stuck?](#still-stuck)

## Nothing shows up

- **Another folder.** By default the lab shows sessions of the open workspace. Set
  `pokeAgents.scope` to `all` (⚙ button) to see every session on this machine.
- **Transcripts elsewhere.** The lab looks for `~/.<tool>/projects/<project>/<session>.jsonl`.
  If your tool keeps them somewhere else, add that folder to `pokeAgents.sessionRoots`.
- **WSL, SSH or containers.** The lab reads the home folder of the machine the extension runs
  on. With a Remote window it runs on the remote side, next to agents started there. With a
  local window and an agent inside WSL, add the WSL folder, for example
  `\\wsl$\Ubuntu\home\<you>\.<tool>\projects`, to `pokeAgents.sessionRoots`.
- **Old sessions.** Sessions silent for longer than `pokeAgents.activeMinutes` (20 by default)
  leave the lab, unless their agent is still at work. Pick **Never** in the ⚙ menu to keep them.

## "Waiting?" while a command is just running long

**Cause.** Without hooks, the lab only reads transcripts, and a transcript says nothing between
the start of a tool and its result. So the lab guesses: a command, web fetch or MCP tool silent
for about a minute and a half, or an edit silent for a few seconds, *may* be waiting for your
approval. The badge then reads `Waiting?`, with a question mark. A long build or install that you
already approved looks exactly the same.

**Fix.** Install the hooks: ⚙, Tools, **Install agent CLI hooks**. The agent CLI then tells the
lab when it asks for a permission, and the guess is no longer used: `Waiting for you` (no question
mark) means it really waits. See [Precise tracking with agent CLI hooks](USAGE.md#precise-tracking-with-agent-cli-hooks-opt-in).

Before 1.7.3, a guessed wait also left the Pokémon at its tool station instead of the help desk.

## The hooks do not seem to work

- **Start a new session.** Hooks apply to sessions started after you installed them.
- **`node` must run where the agent runs.** The agent CLI runs `node <script> <spool>`. Check
  with `node -v` in the terminal where you start your agent (inside WSL or the container too).
- **Install them from the right window.** Run the command from a window whose extension sees the
  agent: a WSL or SSH Remote window installs them on the remote side, with paths valid there.
  From a local Windows window watching a WSL folder, 1.7.3 or later is needed (earlier versions
  wrote Windows paths that WSL cannot run).
- **Check the spool.** Each event adds a line to `<global storage>/hooks/spool/<session>.jsonl`.
  No file after a prompt in a new session means the hook did not run: look at the hook errors
  of your agent CLI.

## A Remote window behaves like an older version

A WSL, SSH or container window runs its own copy of the extension, installed on the remote
side. It is updated apart from your local copy, so it can stay several versions behind. In the
Extensions view, look under the remote's section (for example `WSL: Ubuntu - Installed`) and
update Poke Agents there too.

## A Pokémon lost its level or its species after a reload

Fixed in 1.7.2. A resumed conversation is stored as a new transcript that continues older ones:
earlier versions ignored the older part after a while, so the level dropped, and choices made in
the lab (species, shiny, nickname) were keyed to the old session. Update, then reload the window.

## Pokémon named after a plugin keep appearing

Some plugins run their own agent sessions in the background, without you: a memory plugin's
observer, for example, gets a short prompt after each of your tool calls. Before 1.10.0 each of
those sessions showed up as a Pokémon that thinks for a second, then idles until the plugin stops
writing to it. From 1.10.0 on, sessions whose turns all come from a program stay out of the lab.

To watch them anyway (your own scripts on the agent SDK, say), turn on
**Sessions other tools run** in the ⚙ panel (`pokeAgents.showToolSessions`).

## Grey placeholders instead of Pokémon

Sprites are downloaded from `raw.githubusercontent.com` on first use, then cached. Offline or
behind a proxy that blocks it, the lab shows placeholders. Once online, run ⚙, Tools,
**Download sprites for offline use** to fetch every generation you picked. A broken cache is
fixed by **Clear the sprite cache** in the same section.

## Part of the interface stays in another language

`pokeAgents.language` (⚙, Display) switches the lab, the extension messages and Pokémon names.
The VS Code settings editor and the command titles always follow the VS Code display language
(`Configure Display Language`); that is a VS Code rule, not a bug.

## Still stuck?

1. Ask on the [Poke Agents Discord](https://discord.gg/rjkrThThhT), in English or French. Say
   your OS, editor, agent tool, Poke Agents version, and whether you use WSL, SSH or a container.
   A screenshot of the lab helps a lot.
2. If it looks like a bug, [open an issue](https://github.com/LeonardLeroy/poke-agents/issues/new/choose)
   with the same details.
