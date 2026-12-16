<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.fr.md">🇫🇷 Français</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.pt-BR.md">🇧🇷 Português</a> · <b>🇯🇵 日本語</b> · <a href="README.ko.md">🇰🇷 한국어</a> · <a href="README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  あなたのコーディング エージェントが、VS Code の中の小さなラボで働くドット絵のポケモンになります。
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-%E3%83%A9%E3%83%9C%E3%81%AB%E5%8F%82%E5%8A%A0-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="イーブイとその進化形がサブエージェントに分かれ、作業台から作業台へと歩き回る様子" width="860">
</p>

エージェントのセッションはそれぞれ 1 匹のポケモンになります。タスクを委任すると、サブエージェントに分かれて、
読むときは本棚へ、書くときは机へ、コマンドを実行するときはサーバー ラックへと歩いていきます。
誰が何をしているのか、誰があなたを待っているのかがひと目でわかります。

**ライブで見守る。** **Watch live** ボタンを押すと、コードの隣にタブが開き、作業中のエージェントを追いかけます。読んでいるファイル、差分として表示される編集、ターミナルで実行されるコマンドとその出力、Web 検索とその結果、読んでいるページまで確認できます。

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="エージェントを追いかけるライブ ビュー: Web 検索、差分として表示されるファイル編集、そしてターミナルで失敗するテスト実行" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="森のキャンプ" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="ビーチ" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="洞窟" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="雪のロッジ" width="200">
</p>

## インストール

1. **Poke Agents** を
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents)、
   拡張機能ビュー（`poke agents` で検索）、または次のコマンドでインストールします。
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. 下部のパネルで、ターミナルの隣にある **Poke Agents** タブを開きます（またはコマンド パレットから
   `Poke Agents: Show Lab` を実行します）。
3. このワークスペースでエージェントを起動します。ポケモンがラボに入ってきます。

Windows、macOS、Linux、Cursor、VSCodium については[インストール ガイド](docs/INSTALL.md)（英語）を参照してください。

## 対応ツール

JSONL 形式のトランスクリプトを `~/.<tool>/projects` に保存するエージェント CLI であれば、どれでも使えます。
ターミナルで実行しても、エディターのサイド パネルで実行しても、デスクトップ アプリで実行しても、書き込まれるファイルは同じです。
ほかのフォルダーは `pokeAgents.sessionRoots` で追加できます。

今後対応予定です。協力を歓迎します: [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89)、
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90)、
[Copilot のエージェント モード](https://github.com/LeonardLeroy/poke-agents/issues/91)、
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92)。

## 機能

家具はそれぞれ作業台になっています。読むための**図書館**、書くための**机**、コマンドを実行する
**サーバー ラック**、検索する**地図テーブル**、Web を閲覧する**ラジオ**、その他のツール用の**作業台**、
エージェントがあなたを待っているときの**受付デスク**、委任するための**テレポーター**、そして眠るための**クッション**です。

**ポケモンをクリック**すると、そのポケモンを追跡できます。タスク、ToDo リスト、変更したファイル、最近のアクション、トークン、モデル、ブランチが表示されます。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="選択したエージェントの詳細カード">

**生きているラボ。** 昼と夜はあなたの時計に合わせて移り変わり、暗くなるとランプが灯り、エラーが積み重なると雨が降り、テストが通ると晴れ間がのぞきます。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="昼のラボで作業するサブエージェントたち">

**バックグラウンド作業のための地下室。** 開発サーバー、モニター、時間のかかるコマンドは、地下のマシンで実行され、誰が起動したかも表示されます。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="バックグラウンド タスクが動いている地下室">

**1025 種類のポケモン、レベル、そしてポケモン図鑑。** エージェントごとに、好きなポケモン、アローラのすがた、ガラルのすがた、ヒスイのすがた、パルデアのすがた、色違い、ニックネームを選べます。サブエージェントは同じ進化系統から登場し、ポケモンは働くうちにレベルが上がって進化します。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="ポケモン選択画面">

**ラボを模様替え。** 家具の移動、回転、追加、削除、床のペイントができ、レイアウトは JSON で共有できます。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="レイアウト エディター">

**すべての設定がワンクリックで。** ⚙ パネルから、登場エフェクト、世代、タイプ、照明、天気、言語（英語、フランス語、スペイン語、韓国語）などをその場で変更できます。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="設定パネル">

ほかにも、エクスポートできる**セッション統計**、ターミナルで新しいエージェントを起動する **+** ボタン、
アクティビティの吹き出し、持ち物、そして「あなたを待っています」を正確に通知するための
オプトインの CLI フックがあります。
詳しくは[使い方ガイド](docs/USAGE.md)（英語）をご覧ください。

## シーン

ラボの雰囲気が好みではありませんか？レイアウト エディター（✎）を開いて別の **Scene** を選ぶと、
チームを森のキャンプ、ビーチ、洞窟、雪のロッジへ移動できます。どのシーンにもすべての作業台がそろっていて、
それぞれのレイアウトが保存されます。ラボは現実の季節にも合わせて変化します。シーンのすぐ下で季節を選ぶこともできます。

**森のキャンプ**: たき火、テント、モミの木、寝袋。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="森のキャンプ">

**ビーチ**: ティキトーチ、ヤシの木、パラソル、タオル。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="ビーチ">

**洞窟**: ランタンと光るクリスタル。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="洞窟">

**雪のロッジ**: 暖炉と雪をかぶったモミの木。

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="雪のロッジ">

## ヘルプ

何かおかしいと感じたら、[トラブルシューティング ガイド](docs/TROUBLESHOOTING.md)（英語）に既知の問題と
その解決方法がまとめてあります。そこで見つからない場合は、[Discord](https://discord.gg/rjkrThThhT) で質問してください。

## コミュニティ

[Poke Agents の Discord](https://discord.gg/rjkrThThhT) に参加して、あなたのラボを見せたり、色違いを自慢したり、
質問したり、アイデアを提案したりしてください。Discord では英語とフランス語が使われていますが、日本語話者の方も大歓迎です。

スプライトは関連リポジトリ
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites) で管理しています。これは
PMD Sprite Collab を毎週ミラーリングしたもので、元のソースがなくなってもラボが動き続けるようにしています。

## コントリビューション

アイデア、バグ報告、プル リクエストを歓迎します。まずは [CONTRIBUTING.md](CONTRIBUTING.md)（英語）と
[good first issues](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue) をご覧ください。
全 9 世代に対応済みです。今後の予定は [issues](https://github.com/LeonardLeroy/poke-agents/issues) に
まとめています。

ラボづくりに協力してくれたみなさん、ありがとうございます。

<a href="https://github.com/LeonardLeroy/poke-agents/graphs/contributors"><img src="https://contrib.rocks/image?repo=LeonardLeroy/poke-agents" alt="Contributors"></a>

## 法的事項

本プロジェクトは非公式のファン プロジェクトであり、Nintendo、Creatures Inc.、GAME FREAK inc.、
The Pokémon Company とは一切関係がなく、これらの企業による承認も受けていません。Pokémon および
Pokémon のキャラクター名は、それぞれの権利者の商標です。

このリポジトリには Pokémon のアートワークは一切含まれていません。スプライトはコミュニティ プロジェクト
[PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) のもので、そのライセンス（CC BY-NC 4.0）の
もとで提供されています。そのため、この拡張機能は現在も今後も無料です。スプライトは実行時に、毎週同期される
ミラー [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites) からダウンロードされ、
フォールバックとして Sprite Collab 本体が使われます。すべてのスプライト アーティストは
[CREDITS.md](CREDITS.md) にクレジットされています。ラボの背景はオリジナルのドット絵です。
ソース コードは MIT ライセンスです。
