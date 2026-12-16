<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.fr.md">🇫🇷 Français</a> · <b>🇪🇸 Español</b> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.pt-BR.md">🇧🇷 Português</a> · <a href="README.ja.md">🇯🇵 日本語</a> · <a href="README.ko.md">🇰🇷 한국어</a> · <a href="README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  Tus agentes de código, como Pokémon de pixel art trabajando en un pequeño laboratorio dentro de VS Code.
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-%C3%BAnete%20al%20labo-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="Eevee y sus evoluciones se dividen en subagentes y caminan de un puesto de trabajo a otro" width="860">
</p>

Cada sesión de agente se convierte en un Pokémon. Cuando delega, se divide en subagentes que
van a las estanterías a leer, a los escritorios a escribir y a los racks de servidores a ejecutar
comandos. De un vistazo ves quién hace qué y quién te está esperando.

**Míralo en directo.** El botón **Watch live** abre una pestaña junto a tu código que sigue al agente mientras trabaja: los archivos que lee, sus ediciones como diffs, sus comandos en una terminal con su salida, sus búsquedas web con sus resultados y las páginas que lee.

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="La vista en directo sigue a un agente: una búsqueda web, una edición de archivo como diff y luego pruebas que fallan en una terminal" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="El campamento en el bosque" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="La playa" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="La cueva" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="El refugio nevado" width="200">
</p>

## Instalación

1. Instala **Poke Agents** desde el
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents),
   la vista de Extensiones (busca `poke agents`), o:
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. Abre la pestaña **Poke Agents** en el panel inferior, junto a la Terminal (o ejecuta
   `Poke Agents: Show Lab` desde la paleta de comandos).
3. Inicia un agente en este espacio de trabajo. Entrará en el laboratorio.

Windows, macOS, Linux, Cursor y VSCodium: consulta la [guía de instalación](docs/INSTALL.md) (en inglés).

## Compatible con

Cualquier agente de línea de comandos que guarde sus transcripciones JSONL en
`~/.<herramienta>/projects`, tanto si lo ejecutas en una terminal, en el panel lateral del editor
o en su aplicación de escritorio: todos escriben los mismos archivos. Puedes añadir otras
carpetas con `pokeAgents.sessionRoots`.

Próximamente, con ayuda bienvenida: [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89),
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90),
[modo agente de Copilot](https://github.com/LeonardLeroy/poke-agents/issues/91),
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92).

## Funciones

Cada mueble es un puesto de trabajo: la **biblioteca** para leer, los **escritorios** para
escribir, los **racks de servidores** para ejecutar comandos, la **mesa de mapas** para buscar,
la **radio** para navegar por la web, el **banco de trabajo** para otras herramientas, el
**mostrador de ayuda** cuando un agente te espera, el **teletransportador** para delegar y los
**cojines** para dormir.

**Haz clic en un Pokémon** para seguirlo: su tarea, su lista de tareas pendientes, los archivos que ha tocado, sus acciones recientes, tokens, modelo y rama.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="Ficha de detalles de un agente seleccionado">

**Un laboratorio vivo.** El día y la noche siguen tu reloj, las lámparas se encienden al anochecer, llueve cuando se acumulan los errores y sale el sol cuando pasan las pruebas.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="El laboratorio de día, con subagentes trabajando">

**Un sótano para el trabajo en segundo plano.** Servidores de desarrollo, monitores y comandos largos se ejecutan en máquinas que están abajo, junto con quién los inició.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="El sótano con tareas en segundo plano">

**1025 especies, niveles y una Pokédex.** Elige cualquier especie, forma de Alola, Galar, Hisui o Paldea, variocolor o mote para cada agente. Los subagentes vienen de la misma familia evolutiva, y los Pokémon suben de nivel y evolucionan mientras trabajan.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="El selector de especies">

**Reorganiza el laboratorio.** Mueve, gira, añade o quita muebles, pinta el suelo y comparte distribuciones en JSON.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="El editor de distribución">

**Todos los ajustes a un solo clic.** El panel ⚙ cambia en directo los efectos de aparición, las generaciones, los tipos, la iluminación, el clima, el idioma (inglés, francés, español o coreano) y más.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="El panel de ajustes">

Y además: **estadísticas de sesión** exportables, un botón **+** para
lanzar un nuevo agente en una terminal, burbujas de actividad, objetos equipados
y hooks de CLI opcionales para avisos exactos de «te está esperando».
Todo está en la [guía de uso](docs/USAGE.md) (en inglés).

## Escenarios

¿No te va el laboratorio? Abre el editor de distribución (✎) y elige otra **Escena** para llevar
al equipo a un campamento en el bosque, una playa, una cueva o un refugio nevado. Cada escena
mantiene todos los puestos de trabajo y tiene su propia distribución guardada. El laboratorio
también sigue la estación real, o la que elijas justo debajo de la escena.

**Campamento en el bosque**: hoguera, tienda, abetos y sacos de dormir.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="El campamento en el bosque">

**Playa**: antorcha tiki, palmeras, sombrilla y toallas.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="La playa">

**Cueva**: faroles y cristales brillantes.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="La cueva">

**Refugio nevado**: chimenea y abetos nevados.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="El refugio nevado">

## Ayuda

¿Algo no va bien? La [guía de solución de problemas](docs/TROUBLESHOOTING.md) (en inglés) recoge
los problemas conocidos y sus soluciones. ¿No está en la lista? Pregunta en el [Discord](https://discord.gg/rjkrThThhT).

## Comunidad

Únete al [Discord de Poke Agents](https://discord.gg/rjkrThThhT) para enseñar tu laboratorio,
compartir tus Pokémon variocolor, pedir ayuda o proponer ideas. Tanto el inglés como el francés
son bienvenidos.

Los sprites viven en un repositorio complementario,
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites): un espejo semanal de
PMD Sprite Collab que mantiene el laboratorio funcionando aunque la fuente original desaparezca.

## Contribuir

Las ideas, los errores y las pull requests son bienvenidos. Empieza por
[CONTRIBUTING.md](CONTRIBUTING.md) (en inglés) y las
[incidencias para empezar](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue).
Las nueve generaciones ya están; las
[incidencias](https://github.com/LeonardLeroy/poke-agents/issues) muestran lo que está por venir.

Gracias a todas las personas que ayudaron a construir el laboratorio:

<a href="https://github.com/LeonardLeroy/poke-agents/graphs/contributors"><img src="https://contrib.rocks/image?repo=LeonardLeroy/poke-agents" alt="Contributors"></a>

## Aviso legal

Proyecto de fans no oficial, sin relación con Nintendo, Creatures Inc., GAME FREAK inc. ni
The Pokémon Company, ni respaldado por ellos. Pokémon y los nombres de los personajes Pokémon son
marcas de sus respectivos propietarios.

Este repositorio no almacena ningún material gráfico de Pokémon. Los sprites vienen del proyecto
comunitario [PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) y siguen bajo su
licencia (CC BY-NC 4.0), así que esta extensión es y seguirá siendo gratuita. Se descargan
en tiempo de ejecución desde [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites),
un espejo sincronizado cada semana, con Sprite Collab como respaldo. Cada artista de sprites
está acreditado en [CREDITS.md](CREDITS.md). El decorado del laboratorio es pixel art original.
El código fuente tiene licencia MIT.
