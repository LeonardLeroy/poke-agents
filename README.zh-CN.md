<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.fr.md">🇫🇷 Français</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.pt-BR.md">🇧🇷 Português</a> · <a href="README.ja.md">🇯🇵 日本語</a> · <a href="README.ko.md">🇰🇷 한국어</a> · <b>🇨🇳 简体中文</b>
</p>

<p align="center">
  让你的编程智能体化身像素宝可梦，在 VS Code 里的小实验室中工作。
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-%E5%8A%A0%E5%85%A5%E5%AE%9E%E9%AA%8C%E5%AE%A4-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="伊布和它的进化形态分裂成子智能体，在各个工位之间来回走动" width="860">
</p>

每个智能体会话都会变成一只宝可梦。当它委派任务时，会分裂成多个子智能体：走到书架前阅读，
走到书桌前写作，走到服务器机架前运行命令。谁在做什么、谁在等你，一目了然。

**实时观看。** **Watch live** 按钮会在代码旁打开一个选项卡，实时跟随智能体的工作过程：它读取的文件、以 diff 形式显示的编辑内容、在终端中执行的命令及其输出、网页搜索及其结果，以及它阅读的页面。

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="实时视图跟随一个智能体：一次网页搜索、一次以 diff 形式显示的文件编辑，然后在终端中运行失败的测试" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="森林营地" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="海滩" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="洞穴" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="雪中小屋" width="200">
</p>

## 安装

1. 从 [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents)、
   扩展视图（搜索 `poke agents`）安装 **Poke Agents**，或者运行：
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. 在底部面板中打开 **Poke Agents** 选项卡，它就在终端旁边（或在命令面板中运行
   `Poke Agents: Show Lab`）。
3. 在当前工作区中启动一个智能体，它就会走进实验室。

Windows、macOS、Linux、Cursor 和 VSCodium：请参阅[安装指南](docs/INSTALL.md)（英文）。

## 兼容工具

只要某个智能体 CLI 把 JSONL 会话记录保存在 `~/.<tool>/projects` 中，无论你是在终端、
编辑器侧边栏还是桌面应用中运行它，都能使用：它们写入的都是相同的文件。其他文件夹可以通过
`pokeAgents.sessionRoots` 添加。

即将支持，欢迎帮忙：[Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89)、
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90)、
[Copilot 智能体模式](https://github.com/LeonardLeroy/poke-agents/issues/91)、
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92)。

## 功能

每件家具都是一个工位：**图书馆**用来阅读，**书桌**用来写作，**服务器机架**用来运行命令，
**地图桌**用来搜索，**收音机**用来浏览网页，**工作台**用于其他工具，**服务台**表示智能体在等你，
**传送器**用来委派任务，**坐垫**用来睡觉。

**点击一只宝可梦**即可跟随它：查看它的任务、待办事项列表、改动过的文件、最近的操作、token 用量、模型和分支。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="选中智能体的详情卡片">

**生机勃勃的实验室。** 昼夜跟随你的时钟变化，天黑后灯会亮起，错误堆积时会下雨，测试全部通过后太阳就会出来。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="白天的实验室，子智能体正在工作">

**后台任务的地下室。** 开发服务器、监视进程和长时间运行的命令都在楼下的机器上运行，并标明由谁启动。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="运行后台任务的地下室">

**1025 个物种、等级和宝可梦图鉴。** 可以为每个智能体选择任意物种、阿罗拉的样子、伽勒尔的样子、洗翠的样子或帕底亚的样子，设为异色，或为它起个昵称。子智能体来自同一进化链，宝可梦会在工作中升级和进化。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="物种选择器">

**重新布置实验室。** 移动、旋转、添加或移除家具，粉刷地板，以 JSON 分享布局。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="布局编辑器">

**所有设置，一键即达。** ⚙ 面板可实时更改出场特效、世代、属性、光照、天气、语言（英语、法语、西班牙语或韩语）等。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="设置面板">

此外还有：可导出的**会话统计**、在终端中启动新智能体的 **+** 按钮、活动气泡、携带物品，
以及可选择启用的 CLI 钩子，用于精准的“正在等你”提醒。
详见[使用指南](docs/USAGE.md)（英文）。

## 场景

不喜欢实验室？打开布局编辑器（✎）并选择另一个 **Scene**，就能把团队搬到森林营地、海滩、
洞穴或雪中小屋。每个场景都保留所有工位，并拥有各自保存的布局。实验室还会跟随真实季节，
或者跟随你在场景下方选择的季节。

**森林营地**：篝火、帐篷、冷杉和睡袋。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="森林营地">

**海滩**：提基火把、棕榈树、遮阳伞和毛巾。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="海滩">

**洞穴**：灯笼和发光的水晶。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="洞穴">

**雪中小屋**：壁炉和覆雪的冷杉。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="雪中小屋">

## 帮助

遇到问题？[故障排除指南](docs/TROUBLESHOOTING.md)（英文）列出了已知问题及其解决方法。
还是没找到？请到 [Discord](https://discord.gg/rjkrThThhT) 提问。

## 社区

加入 [Poke Agents Discord](https://discord.gg/rjkrThThhT)，展示你的实验室，分享你的异色宝可梦，
寻求帮助或提出建议。社区使用英语和法语交流，也非常欢迎说中文的朋友加入。

精灵图存放在配套仓库
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites) 中：它是
PMD Sprite Collab 的每周镜像，即使原始来源消失，实验室也能继续运行。

## 参与贡献

欢迎提出想法、报告 bug 和提交 pull request。请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)（英文）和
[good first issues](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue)。
全部九个世代均已加入；后续计划请查看 [issues](https://github.com/LeonardLeroy/poke-agents/issues)。

感谢所有帮助建造实验室的人：

<a href="https://github.com/LeonardLeroy/poke-agents/graphs/contributors"><img src="https://contrib.rocks/image?repo=LeonardLeroy/poke-agents" alt="Contributors"></a>

## 法律声明

本项目为非官方粉丝项目，与 Nintendo、Creatures Inc.、GAME FREAK inc. 或 The Pokémon Company
无关，也未获得其认可。Pokémon 及宝可梦角色名称是其各自所有者的商标。

本仓库不存储任何宝可梦美术作品。精灵图来自社区项目
[PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab)，并继续遵循其许可协议
（CC BY-NC 4.0），因此本扩展现在免费，将来也会一直免费。精灵图在运行时从
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites)（每周同步的镜像）下载，
并以 Sprite Collab 本身作为备用来源。每位精灵图作者都在 [CREDITS.md](CREDITS.md) 中署名。
实验室场景为原创像素画。
源代码采用 MIT 许可证。
