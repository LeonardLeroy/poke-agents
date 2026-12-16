<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.fr.md">🇫🇷 Français</a> · <a href="README.es.md">🇪🇸 Español</a> · <b>🇩🇪 Deutsch</b> · <a href="README.pt-BR.md">🇧🇷 Português</a> · <a href="README.ja.md">🇯🇵 日本語</a> · <a href="README.ko.md">🇰🇷 한국어</a> · <a href="README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  Deine Coding-Agents als Pixel-Pokémon, die in einem kleinen Labor in VS Code arbeiten.
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-komm%20ins%20Labor-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="Evoli und seine Entwicklungen teilen sich in Sub-Agents auf und laufen von Arbeitsplatz zu Arbeitsplatz" width="860">
</p>

Jede Agent-Session wird zu einem Pokémon. Wenn es delegiert, teilt es sich in Sub-Agents auf, die
zu den Bücherregalen laufen, um zu lesen, zu den Schreibtischen, um zu schreiben, und zu den
Serverschränken, um Befehle auszuführen. Du siehst auf einen Blick, wer was macht und wer auf
dich wartet.

**Schau live zu.** Der Button **Watch live** öffnet neben deinem Code einen Tab, der dem Agent bei der Arbeit folgt: die Dateien, die er liest, seine Änderungen als Diffs, seine Befehle in einem Terminal samt Ausgabe, seine Websuchen mit ihren Ergebnissen und die Seiten, die er liest.

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="Die Live-Ansicht folgt einem Agent: eine Websuche, eine Dateiänderung als Diff, dann ein fehlschlagender Testlauf im Terminal" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="Das Waldcamp" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="Der Strand" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="Die Höhle" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="Die verschneite Hütte" width="200">
</p>

## Installation

1. Installiere **Poke Agents** aus dem
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents),
   über die Erweiterungsansicht (suche nach `poke agents`) oder so:
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. Öffne den Tab **Poke Agents** im unteren Panel neben Terminal (oder führe
   `Poke Agents: Show Lab` über die Befehlspalette aus).
3. Starte einen Agent in diesem Workspace. Er kommt ins Labor.

Windows, macOS, Linux, Cursor und VSCodium: siehe die [Installationsanleitung](docs/INSTALL.md) (auf Englisch).

## Funktioniert mit

Jede Agent-CLI, die JSONL-Transkripte in `~/.<tool>/projects` speichert, egal ob du sie im
Terminal, im Seitenpanel des Editors oder in ihrer Desktop-App nutzt: Alle schreiben dieselben
Dateien. Weitere Ordner kannst du mit `pokeAgents.sessionRoots` hinzufügen.

Demnächst, Hilfe willkommen: [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89),
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90),
[Agent-Modus von Copilot](https://github.com/LeonardLeroy/poke-agents/issues/91),
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92).

## Features

Jedes Möbelstück ist ein Arbeitsplatz: die **Bibliothek** zum Lesen, die **Schreibtische** zum
Schreiben, die **Serverschränke** zum Ausführen von Befehlen, der **Kartentisch** zum Suchen, das
**Radio** zum Surfen im Web, die **Werkbank** für andere Tools, der **Empfang**, wenn ein Agent
auf dich wartet, der **Teleporter** zum Delegieren und die **Kissen** zum Schlafen.

**Klick auf ein Pokémon**, um ihm zu folgen: seine Aufgabe, seine Todo-Liste, bearbeitete Dateien, letzte Aktionen, Tokens, Modell und Branch.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="Detailkarte eines ausgewählten Agents">

**Ein lebendiges Labor.** Tag und Nacht richten sich nach deiner Uhr, die Lampen leuchten im Dunkeln, es regnet, wenn sich Fehler häufen, und nach grünen Tests kommt die Sonne raus.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="Das Labor bei Tag, Sub-Agents bei der Arbeit">

**Ein Keller für Hintergrundarbeit.** Dev-Server, Monitore und lange Befehle laufen unten auf Maschinen, zusammen mit der Info, wer sie gestartet hat.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="Der Keller mit Hintergrundaufgaben">

**1025 Arten, Level und ein Pokédex.** Wähle für jeden Agent eine beliebige Art, Alola-, Galar-, Hisui- oder Paldea-Form, Shiny oder Spitznamen. Sub-Agents stammen aus derselben Entwicklungsreihe, und Pokémon steigen beim Arbeiten im Level auf und entwickeln sich.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="Die Artenauswahl">

**Richte das Labor neu ein.** Verschiebe, drehe, ergänze oder entferne Möbel, streiche den Boden und teile Layouts als JSON.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="Der Layout-Editor">

**Jede Einstellung nur einen Klick entfernt.** Im ⚙ Panel änderst du live Spawn-Effekte, Generationen, Typen, Beleuchtung, Wetter, Sprache (Englisch, Französisch, Spanisch oder Koreanisch) und mehr.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="Das Einstellungspanel">

Außerdem: exportierbare **Session-Statistiken**, ein **+** Button, um
einen neuen Agent im Terminal zu starten, Aktivitätsblasen, getragene Items
und optionale CLI-Hooks für exakte „wartet auf dich“-Hinweise.
Alles steht in der [Bedienungsanleitung](docs/USAGE.md) (auf Englisch).

## Szenen

Kein Labor-Fan? Öffne den Layout-Editor (✎) und wähle eine andere **Scene**, um das Team in ein
Waldcamp, an einen Strand, in eine Höhle oder in eine verschneite Hütte zu schicken. Jede Szene
behält alle Arbeitsplätze und hat ihr eigenes gespeichertes Layout. Das Labor folgt außerdem der
echten Jahreszeit oder der, die du direkt unter der Szene auswählst.

**Waldcamp**: Lagerfeuer, Zelt, Tannen und Schlafsäcke.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="Das Waldcamp">

**Strand**: Tiki-Fackel, Palmen, Sonnenschirm und Handtücher.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="Der Strand">

**Höhle**: Laternen und leuchtende Kristalle.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="Die Höhle">

**Verschneite Hütte**: Kamin und verschneite Tannen.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="Die verschneite Hütte">

## Hilfe

Irgendwas stimmt nicht? Die [Fehlerbehebung](docs/TROUBLESHOOTING.md) (auf Englisch) listet die
bekannten Probleme und ihre Lösungen. Nichts gefunden? Frag auf dem [Discord](https://discord.gg/rjkrThThhT).

## Community

Komm auf den [Poke Agents Discord](https://discord.gg/rjkrThThhT), um dein Labor zu zeigen, deine
Shinies zu teilen, um Hilfe zu bitten oder Ideen vorzuschlagen. Dort wird Englisch und Französisch
gesprochen, und auch Deutschsprachige sind herzlich willkommen.

Die Sprites liegen in einem Begleit-Repository,
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites): ein wöchentlicher
Mirror von PMD Sprite Collab, der das Labor am Laufen hält, selbst wenn die Originalquelle
verschwindet.

## Mitwirken

Ideen, Bugs und Pull Requests sind willkommen. Fang mit [CONTRIBUTING.md](CONTRIBUTING.md)
(auf Englisch) und den [good first issues](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue) an.
Alle neun Generationen sind drin; die [Issues](https://github.com/LeonardLeroy/poke-agents/issues)
zeigen, was als Nächstes kommt.

Danke an alle, die beim Bau des Labors geholfen haben:

<a href="https://github.com/LeonardLeroy/poke-agents/graphs/contributors"><img src="https://contrib.rocks/image?repo=LeonardLeroy/poke-agents" alt="Contributors"></a>

## Rechtliches

Inoffizielles Fanprojekt, weder mit Nintendo, Creatures Inc., GAME FREAK inc. oder
The Pokémon Company verbunden noch von ihnen unterstützt. Pokémon und die Namen der
Pokémon-Charaktere sind Marken ihrer jeweiligen Inhaber.

In diesem Repository sind keine Pokémon-Grafiken gespeichert. Die Sprites stammen aus dem
Community-Projekt [PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) und stehen
weiterhin unter dessen Lizenz (CC BY-NC 4.0), daher ist und bleibt diese Erweiterung kostenlos.
Sie werden zur Laufzeit von [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites)
heruntergeladen, einem jede Woche synchronisierten Mirror, mit Sprite Collab selbst als Fallback.
Alle Sprite-Künstler werden in [CREDITS.md](CREDITS.md) genannt. Die Laborkulisse ist eigene
Pixel Art. Der Quellcode steht unter der MIT-Lizenz.
