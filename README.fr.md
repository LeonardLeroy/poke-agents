<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <b>🇫🇷 Français</b> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.pt-BR.md">🇧🇷 Português</a> · <a href="README.ja.md">🇯🇵 日本語</a> · <a href="README.ko.md">🇰🇷 한국어</a> · <a href="README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  Vos agents de code, en Pokémon pixel art qui travaillent dans un petit labo dans VS Code.
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-rejoindre%20le%20labo-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="Évoli et ses évolutions se divisent en sous-agents et vont d'un poste de travail à l'autre" width="860">
</p>

Chaque session d'agent devient un Pokémon. Quand il délègue, il se divise en sous-agents qui
vont aux étagères pour lire, aux bureaux pour écrire, aux baies de serveurs pour lancer des
commandes. Vous voyez d'un coup d'œil qui fait quoi, et qui vous attend.

**Regardez en direct.** Le bouton **Watch live** ouvre un onglet à côté de votre code qui suit l'agent pendant qu'il travaille : les fichiers qu'il lit, ses modifications en diff, ses commandes dans un terminal avec leur sortie, ses recherches web avec leurs résultats et les pages qu'il lit.

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="La vue en direct suit un agent : une recherche web, une modification de fichier en diff, puis des tests qui échouent dans un terminal" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="Le camp en forêt" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="La plage" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="La grotte" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="Le chalet enneigé" width="200">
</p>

## Installation

1. Installez **Poke Agents** depuis le
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents),
   la vue Extensions (cherchez `poke agents`), ou :
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. Ouvrez l'onglet **Poke Agents** dans le panneau du bas, à côté de Terminal (ou lancez
   `Poke Agents: Show Lab` depuis la palette de commandes).
3. Lancez un agent dans cet espace de travail. Il entre dans le labo.

Windows, macOS, Linux, Cursor et VSCodium : voir le [guide d'installation](docs/INSTALL.md) (en anglais).

## Compatible avec

Tout agent en ligne de commande qui garde ses transcripts JSONL dans `~/.<outil>/projects`, que
vous le lanciez dans un terminal, dans le panneau latéral de l'éditeur ou dans son application
de bureau : ils écrivent tous les mêmes fichiers. D'autres dossiers s'ajoutent avec
`pokeAgents.sessionRoots`.

Bientôt, avec votre aide : [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89),
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90),
[mode agent de Copilot](https://github.com/LeonardLeroy/poke-agents/issues/91),
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92).

## Fonctionnalités

Chaque meuble est un poste de travail : la **bibliothèque** pour lire, les **bureaux** pour
écrire, les **baies de serveurs** pour lancer des commandes, la **table des cartes** pour
chercher, la **radio** pour naviguer sur le web, l'**établi** pour les autres outils, l'**accueil**
quand un agent vous attend, le **téléporteur** pour déléguer et les **coussins** pour dormir.

**Cliquez sur un Pokémon** pour le suivre : sa tâche, sa todo list, les fichiers touchés, ses actions récentes, ses tokens, son modèle et sa branche.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="Fiche détaillée d'un agent sélectionné">

**Un labo vivant.** Le jour et la nuit suivent votre horloge, les lampes s'allument le soir, la pluie tombe quand les erreurs s'accumulent et le soleil revient quand les tests passent.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="Le labo de jour, des sous-agents au travail">

**Un sous-sol pour le travail en arrière plan.** Serveurs de dev, moniteurs et longues commandes tournent sur des machines en bas, avec qui les a lancés.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="Le sous-sol avec les tâches en arrière plan">

**1025 espèces, des niveaux et un Pokédex.** Choisissez n'importe quelle espèce, forme d'Alola, de Galar, de Hisui ou de Paldea, shiny ou surnom pour chaque agent. Les sous-agents viennent de la même famille d'évolution, et les Pokémon montent de niveau et évoluent en travaillant.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="Le choix de l'espèce">

**Réaménagez le labo.** Déplacez, tournez, ajoutez ou retirez des meubles, peignez le sol, partagez vos agencements en JSON.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="L'éditeur d'agencement">

**Tous les réglages à un clic.** Le panneau ⚙ change en direct les effets d'apparition, les générations, les types, l'éclairage, la météo, la langue (anglais, français, espagnol ou coréen) et plus encore.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="Le panneau des réglages">

Et aussi : des **statistiques de session** exportables, un bouton **+** pour
lancer un nouvel agent dans un terminal, des bulles d'activité, des objets tenus
et des hooks CLI optionnels pour des alertes « vous attend » exactes.
Tout est dans le [guide d'utilisation](docs/USAGE.md) (en anglais).

## Décors

Le labo, ce n'est pas votre truc ? Ouvrez l'éditeur d'agencement (✎) et choisissez une autre
**Scène** pour emmener l'équipe dans un camp en forêt, sur une plage, dans une grotte ou dans un
chalet enneigé. Chaque scène garde tous les postes de travail et a son propre agencement. Le labo
suit aussi la vraie saison, ou celle que vous choisissez juste sous la scène.

**Camp en forêt** : feu de camp, tente, sapins et sacs de couchage.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="Le camp en forêt">

**Plage** : torche tiki, palmiers, parasol et serviettes.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="La plage">

**Grotte** : lanternes et cristaux lumineux.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="La grotte">

**Chalet enneigé** : cheminée et sapins sous la neige.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="Le chalet enneigé">

## Aide

Quelque chose cloche ? Le [guide de dépannage](docs/TROUBLESHOOTING.md) (en anglais) liste les
problèmes connus et leurs solutions. Rien trouvé ? Demandez sur le [Discord](https://discord.gg/rjkrThThhT).

## Communauté

Rejoignez le [Discord de Poke Agents](https://discord.gg/rjkrThThhT) pour montrer votre labo,
partager vos shinies, demander de l'aide ou proposer des idées. Anglais et français bienvenus.

Les sprites vivent dans un dépôt compagnon,
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites) : un miroir
hebdomadaire de PMD Sprite Collab qui garde le labo en marche même si la source d'origine disparaît.

## Contribuer

Idées, bugs et pull requests sont les bienvenus. Commencez par [CONTRIBUTING.md](CONTRIBUTING.md)
(en anglais) et les [good first issues](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue).
Les neuf générations sont là ; les [issues](https://github.com/LeonardLeroy/poke-agents/issues)
listent la suite.

Merci à toutes les personnes qui ont aidé à construire le labo :

<a href="https://github.com/LeonardLeroy/poke-agents/graphs/contributors"><img src="https://contrib.rocks/image?repo=LeonardLeroy/poke-agents" alt="Contributors"></a>

## Mentions légales

Projet de fan non officiel, sans lien avec Nintendo, Creatures Inc., GAME FREAK inc. ou
The Pokémon Company, ni approuvé par eux. Pokémon et les noms des personnages Pokémon sont des
marques de leurs propriétaires respectifs.

Aucune illustration Pokémon n'est stockée dans ce dépôt. Les sprites viennent du projet
communautaire [PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) et restent sous sa
licence (CC BY-NC 4.0), donc cette extension est et restera gratuite. Ils sont téléchargés à
l'exécution depuis [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites), un
miroir synchronisé chaque semaine, avec Sprite Collab lui même en secours. Chaque artiste est
crédité dans [CREDITS.md](CREDITS.md). Les décors du labo sont du pixel art original.
Le code source est sous licence MIT.
