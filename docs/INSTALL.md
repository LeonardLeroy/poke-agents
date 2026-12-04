# Install guide

Back to the [README](../README.md). Needs VS Code 1.100 or later, or an editor built on it.

## 1. Install the extension

Pick one.

**From the Extensions view** (VS Code): `Ctrl+Shift+X` (`Cmd+Shift+X` on macOS), search
`poke agents`, click **Install**. Or in a terminal: `code --install-extension leonardleroy.poke-agents`.

**Cursor, VSCodium, Windsurf**: they use Open VSX, where the extension is not published yet. Install the `.vsix` as below.

**From a `.vsix` file**: download it from the
[releases](https://github.com/LeonardLeroy/poke-agents/releases), then either drag it onto the
Extensions view, or run **Extensions: Install from VSIX…** from the command palette, or in a
terminal:

| Editor | Command |
| --- | --- |
| VS Code | `code --install-extension poke-agents-<version>.vsix` |
| Cursor | `cursor --install-extension poke-agents-<version>.vsix` |
| VSCodium | `codium --install-extension poke-agents-<version>.vsix` |

On macOS, if `code` is not found, run **Shell Command: Install 'code' command in PATH** from the
command palette once. On Windows and Linux the installer adds it.

## 2. Open the lab

Command palette, **Poke Agents: Show Lab**. The lab opens in the panel area; drag its tab to the
side bar or a secondary side bar if you prefer.

## 3. Start an agent

Start your agent CLI in the folder open in the editor: in a terminal, in its editor panel or
in its desktop app. Its Pokémon walks in within a second or two. Or use the **+** button of the
team panel, which opens a terminal and runs the command you give it once.

Sprites are downloaded on first use and cached, so the first Pokémon can take a moment.

## Nothing shows up?

- **Another folder.** By default the lab shows sessions of the open workspace. Set
  `pokeAgents.scope` to `all` (⚙ button) to see every session on this machine.
- **Transcripts elsewhere.** The lab looks for `~/.<tool>/projects/<project>/<session>.jsonl`.
  If your tool keeps them somewhere else, add that folder to `pokeAgents.sessionRoots`.
- **WSL, SSH or containers.** The lab reads the home folder of the machine the extension runs
  on. With a Remote window it runs on the remote side, next to agents started there. With a
  local window and an agent inside WSL, add the WSL folder, for example
  `\\wsl$\Ubuntu\home\<you>\.<tool>\projects`, to `pokeAgents.sessionRoots`.
- **Offline or behind a proxy.** Sprites come from `raw.githubusercontent.com`; without it, the
  lab shows placeholders.
- **Hooks.** The optional CLI hooks need `node` on the `PATH` of the agent CLI.

Still stuck? [Open an issue](https://github.com/LeonardLeroy/poke-agents/issues/new/choose) with
your OS, editor and agent tool.
