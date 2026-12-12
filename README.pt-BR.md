<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.fr.md">🇫🇷 Français</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <b>🇧🇷 Português</b> · <a href="README.ja.md">🇯🇵 日本語</a> · <a href="README.ko.md">🇰🇷 한국어</a> · <a href="README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  Seus agentes de código, como Pokémon em pixel art trabalhando em um pequeno laboratório dentro do VS Code.
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-entre%20no%20lab-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="Eevee e suas evoluções se dividindo em subagentes e andando de uma estação de trabalho para outra" width="860">
</p>

Cada sessão de agente vira um Pokémon. Quando ele delega, se divide em subagentes que vão até
as estantes para ler, até as mesas para escrever, até os racks de servidores para rodar comandos.
Você vê num relance quem faz o quê, e quem está esperando por você.

**Assista ao vivo.** O botão **Watch live** abre uma aba ao lado do seu código que acompanha o agente enquanto ele trabalha: os arquivos que ele lê, as edições como diffs, os comandos num terminal com a saída, as pesquisas na web com os resultados e as páginas que ele lê.

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="A visualização ao vivo acompanhando um agente: uma pesquisa na web, uma edição de arquivo mostrada como diff e depois testes falhando num terminal" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="O acampamento na floresta" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="A praia" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="A caverna" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="O chalé na neve" width="200">
</p>

## Instalação

1. Instale o **Poke Agents** pelo
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents),
   pela visualização Extensões (pesquise `poke agents`) ou com:
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. Abra a aba **Poke Agents** no painel inferior, ao lado do Terminal (ou execute
   `Poke Agents: Show Lab` na paleta de comandos).
3. Inicie um agente neste workspace. Ele entra no laboratório.

Windows, macOS, Linux, Cursor e VSCodium: veja o [guia de instalação](docs/INSTALL.md) (em inglês).

## Compatível com

Qualquer agente de linha de comando que salve transcrições JSONL em `~/.<ferramenta>/projects`,
seja rodando num terminal, no painel lateral do editor ou no app desktop: todos escrevem os mesmos
arquivos. Outras pastas podem ser adicionadas com `pokeAgents.sessionRoots`.

Em breve, ajuda é bem-vinda: [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89),
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90),
[modo agente do Copilot](https://github.com/LeonardLeroy/poke-agents/issues/91),
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92).

## Recursos

Cada móvel é uma estação de trabalho: a **biblioteca** para ler, as **mesas** para escrever, os
**racks de servidores** para rodar comandos, a **mesa de mapas** para pesquisar, o **rádio** para
navegar na web, a **bancada** para outras ferramentas, o **balcão de ajuda** quando um agente espera
por você, o **teletransportador** para delegar e as **almofadas** para dormir.

**Clique em um Pokémon** para acompanhá-lo: a tarefa, a lista de pendências, os arquivos alterados, as ações recentes, tokens, modelo e branch.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="Card de detalhes de um agente selecionado">

**Um laboratório vivo.** O dia e a noite seguem o seu relógio, as luminárias acendem quando escurece, chove enquanto os erros se acumulam e o sol aparece depois de testes verdes.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="O laboratório de dia, com subagentes trabalhando">

**Um porão para o trabalho em segundo plano.** Servidores de desenvolvimento, monitores e comandos longos rodam em máquinas no andar de baixo, com quem os iniciou.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="O porão com tarefas em segundo plano">

**1025 espécies, níveis e uma Pokédex.** Escolha qualquer espécie, forma de Alola, Galar, Hisui ou Paldea, versão shiny ou apelido para cada agente. Os subagentes vêm da mesma família evolutiva, e os Pokémon sobem de nível e evoluem enquanto trabalham.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="O seletor de espécies">

**Reorganize o laboratório.** Mova, gire, adicione ou remova móveis, pinte o chão e compartilhe layouts em JSON.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="O editor de layout">

**Todas as configurações a um clique.** O painel ⚙ muda ao vivo os efeitos de surgimento, as gerações, os tipos, a iluminação, o clima, o idioma (inglês, francês, espanhol ou coreano) e muito mais.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="O painel de configurações">

E também: **estatísticas de sessão** exportáveis, um botão **+** para
iniciar um novo agente num terminal, balões de atividade, itens segurados
e hooks de CLI opcionais para alertas precisos de "esperando por você".
Está tudo no [guia de uso](docs/USAGE.md) (em inglês).

## Cenários

Não curte laboratório? Abra o editor de layout (✎) e escolha outra **Scene** para levar a equipe
a um acampamento na floresta, uma praia, uma caverna ou um chalé na neve. Cada cenário mantém todas
as estações de trabalho e tem seu próprio layout salvo. O laboratório também segue a estação do ano
real, ou a que você escolher logo abaixo do cenário.

**Acampamento na floresta**: fogueira, barraca, pinheiros e sacos de dormir.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="O acampamento na floresta">

**Praia**: tocha tiki, palmeiras, guarda-sol e toalhas.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="A praia">

**Caverna**: lanternas e cristais brilhantes.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="A caverna">

**Chalé na neve**: lareira e pinheiros cobertos de neve.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="O chalé na neve">

## Ajuda

Algo parece errado? O [guia de solução de problemas](docs/TROUBLESHOOTING.md) (em inglês) lista os
problemas conhecidos e como resolvê-los. Não achou nada lá? Pergunte no [Discord](https://discord.gg/rjkrThThhT).

## Comunidade

Entre no [Discord do Poke Agents](https://discord.gg/rjkrThThhT) para mostrar seu laboratório,
compartilhar seus shinies, pedir ajuda ou sugerir ideias. A conversa é em inglês e francês, e quem
fala português é muito bem-vindo.

Os sprites ficam em um repositório complementar,
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites): um espelho semanal do
PMD Sprite Collab que mantém o laboratório funcionando mesmo se a fonte original sair do ar.

## Como contribuir

Ideias, bugs e pull requests são bem-vindos. Comece pelo [CONTRIBUTING.md](CONTRIBUTING.md)
(em inglês) e pelas [good first issues](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue).
As nove gerações já estão incluídas; as [issues](https://github.com/LeonardLeroy/poke-agents/issues)
mostram o que vem a seguir.

## Aviso legal

Projeto de fã não oficial, sem vínculo com Nintendo, Creatures Inc., GAME FREAK inc. ou
The Pokémon Company, nem endossado por elas. Pokémon e os nomes dos personagens Pokémon são
marcas registradas de seus respectivos proprietários.

Nenhuma arte de Pokémon é armazenada neste repositório. Os sprites vêm do projeto comunitário
[PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) e continuam sob a licença dele
(CC BY-NC 4.0), por isso esta extensão é e continuará sendo gratuita. Eles são baixados em tempo
de execução a partir do [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites),
um espelho sincronizado toda semana, com o próprio Sprite Collab como alternativa. Cada artista de
sprites recebe crédito no [CREDITS.md](CREDITS.md). O cenário do laboratório é pixel art original.
O código-fonte está sob a licença MIT.
