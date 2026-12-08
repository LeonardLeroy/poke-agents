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

See the [troubleshooting guide](TROUBLESHOOTING.md#nothing-shows-up): other folders, transcripts kept
elsewhere, WSL, SSH or containers. It also covers hooks, Remote windows and the other known
problems, and where to ask when none of it helps.
