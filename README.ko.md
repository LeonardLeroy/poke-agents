<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.fr.md">🇫🇷 Français</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.pt-BR.md">🇧🇷 Português</a> · <a href="README.ja.md">🇯🇵 日本語</a> · <b>🇰🇷 한국어</b> · <a href="README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  VS Code 속 작은 연구소에서 픽셀 아트 포켓몬이 되어 살아 움직이는 코딩 에이전트를 만나 보세요.
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace 버전" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-%EC%97%B0%EA%B5%AC%EC%86%8C%EC%97%90%20%ED%95%A9%EB%A5%98%ED%95%98%EA%B8%B0-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="이브이와 그 진화형들이 서브 에이전트로 나뉘어 작업 공간을 오가는 모습" width="860">
</p>

에이전트 세션 하나하나가 포켓몬이 됩니다. 작업을 위임하면 서브 에이전트가 등장해 파일을
읽을 때는 책장으로, 쓸 때는 책상으로, 명령을 실행할 때는 서버 랙으로 걸어갑니다. 누가 무엇을 하는지, 누가 여러분을 기다리는지 한눈에 볼 수 있어요.

**에이전트의 작업을 실시간으로 지켜보세요.** **Watch live** 버튼을 누르면 코드 옆에 새 탭이 열리고, 작업 중인 에이전트를 따라갑니다.
에이전트가 읽고 있는 파일, diff로 표시되는 변경 사항, 터미널에서 실행하는 명령과 그 출력, 웹 검색과 검색 결과,
열람 중인 웹페이지까지 실시간으로 확인할 수 있습니다.

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="에이전트의 실시간 작업 화면: 웹 검색, diff로 표시되는 파일 변경 사항, 터미널에서 실행한 테스트의 실패 결과" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="숲속 캠프" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="해변" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="동굴" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="눈 덮인 산장" width="200">
</p>

## 설치

1. **Poke Agents**를
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents)에서 설치하거나,
   VS Code의 확장 프로그램 뷰에서 `poke agents`를 검색하여 설치합니다. 다음 명령으로도 설치할 수 있습니다.
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. 하단 패널에서 터미널 옆에 있는 **Poke Agents** 탭을 엽니다. 명령 팔레트에서
   `Poke Agents: Show Lab`을 실행해도 됩니다.
3. 현재 작업 영역에서 에이전트를 실행하면 포켓몬이 연구소로 걸어 들어옵니다.

Windows, macOS, Linux, Cursor 및 VSCodium에서의 설치 방법은 [설치 가이드](docs/INSTALL.md)(영어)를 참고하세요.

## 지원 도구

`~/.<tool>/projects` 경로에 JSONL 형식의 세션 기록을 저장하는 모든 에이전트 CLI를 지원합니다.
터미널, 에디터의 사이드 패널, 데스크톱 앱 중 어디에서 실행하든 같은 기록 파일에 저장하기 때문입니다.
`pokeAgents.sessionRoots` 설정을 통해 다른 경로를 추가할 수도 있습니다.

다음 도구도 지원할 예정입니다. 관련 기여를 환영합니다: [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89),
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90),
[Copilot 에이전트 모드](https://github.com/LeonardLeroy/poke-agents/issues/91),
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92).

## 기능

연구소의 모든 가구에는 각자의 역할이 있습니다. 에이전트는 파일을 읽을 때 **서재**, 쓸 때 **책상**,
명령을 실행할 때 **서버 랙**, 검색할 때 **지도 테이블**, 웹을 탐색할 때 **라디오**,
그 밖의 도구를 사용할 때 **작업대**, 사용자의 응답을 기다릴 때 **안내 데스크**,
작업을 위임할 때 **순간이동 장치**, 잠을 잘 때 **쿠션**을 이용합니다.

**포켓몬을 클릭**하면 따라가 활동을 확인할 수 있습니다. 현재 작업, 할 일 목록, 작업에 사용한 파일,
최근 활동, 토큰 사용량, 모델, 브랜치가 표시됩니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="선택한 에이전트의 상세 정보 카드">

**살아 움직이는 연구소.** 실제 시간에 따라 낮과 밤이 바뀌고, 해가 지면 조명이 켜집니다.
오류가 쌓이면 비가 내리고, 테스트를 통과하면 다시 해가 뜹니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="낮 시간대의 연구소에서 작업하는 서브 에이전트들">

**백그라운드 작업을 위한 지하실.** 개발 서버, 모니터링 작업, 오래 걸리는 명령은 지하실의 장비에서
실행되며, 어떤 에이전트가 시작했는지도 표시됩니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="백그라운드 작업이 진행 중인 지하실">

**1,025종의 포켓몬과 레벨 시스템, 포켓몬 도감.** 에이전트마다 원하는 포켓몬을 선택하고, 리전폼(알로라의 모습,
가라르의 모습, 히스이의 모습, 팔데아의 모습), 색이 다른 모습, 닉네임 등을 설정할 수 있습니다.
서브 에이전트는 같은 진화 계열의 포켓몬으로 등장하며, 포켓몬은 작업을 수행하면서 레벨이 오르고 진화합니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="포켓몬 선택 화면">

**연구소를 꾸며 보세요.** 가구를 이동하거나 회전시키고, 추가하거나 제거할 수 있습니다.
바닥을 색칠하고, 완성한 배치를 JSON 형식으로 공유할 수도 있습니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="배치 편집기">

**모든 설정을 클릭 한 번으로.** ⚙ 설정 패널에서 등장 효과, 세대, 타입, 조명, 날씨,
언어(영어, 프랑스어, 스페인어, 한국어) 등을 실시간으로 변경할 수 있습니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="설정 패널">

그 밖에도 **세션 통계** 내보내기, 터미널에서 새 에이전트를 실행하는 **+** 버튼, 활동 말풍선,
지닌물건 등의 기능이 있습니다. 에이전트가 사용자의 응답을 기다리는 시점을 정확히 알려 주는
CLI 훅도 선택적으로 활성화할 수 있습니다.
자세한 내용은 [사용 가이드](docs/USAGE.md)(영어)를 참고하세요.

## 테마

연구소 대신 다른 공간을 원하시나요? 배치 편집기(✎)를 열고 **Scene**에서 원하는 테마를 선택해 보세요.
팀의 작업 공간을 숲속 캠프, 해변, 동굴 또는 눈 덮인 산장으로 바꿀 수 있습니다.
모든 테마에서 동일한 작업 시설을 이용할 수 있으며, 배치는 테마별로 저장됩니다.
연구소는 실제 계절에 맞춰 변화하며, 테마 선택 항목 바로 아래에서 원하는 계절을 직접 설정할 수도 있습니다.

**숲속 캠프**: 모닥불, 텐트, 전나무, 침낭.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="숲속 캠프">

**해변**: 티키 횃불, 야자수, 파라솔, 수건.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="해변">

**동굴**: 랜턴과 빛나는 수정.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="동굴">

**눈 덮인 산장**: 벽난로와 눈 쌓인 전나무.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="눈 덮인 산장">

## 도움말

문제가 발생했나요? [문제 해결 가이드](docs/TROUBLESHOOTING.md)(영어)에 알려진 문제와 해결 방법이
정리되어 있습니다. 해당 문제를 찾을 수 없다면 [Discord](https://discord.gg/rjkrThThhT)에서 문의해 주세요.

## 커뮤니티

[Poke Agents Discord](https://discord.gg/rjkrThThhT)에 참여해 여러분의 연구소를 자랑하고, 색이 다른 포켓몬을
공유하거나 도움을 요청하고 아이디어를 제안해 보세요. Discord에서는 영어와 프랑스어를 사용하지만, 한국어 사용자도 언제나 환영합니다.

스프라이트는 별도 저장소인
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites)에서 관리합니다.
PMD Sprite Collab의 데이터를 매주 미러링하는 저장소로, 원본을 이용할 수 없게 되더라도
연구소가 계속 작동할 수 있도록 합니다.

## 기여하기

아이디어 제안, 버그 제보, 풀 리퀘스트(PR)를 모두 환영합니다.
[CONTRIBUTING.md](CONTRIBUTING.md)(영어)와
[입문자를 위한 이슈(good first issue)](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue)부터 시작해 보세요.
현재 포켓몬 1~9세대를 모두 지원하며, 앞으로의 개발 계획은 [이슈 목록](https://github.com/LeonardLeroy/poke-agents/issues)에서
확인할 수 있습니다.

연구소를 함께 만들어 준 모든 분께 감사드립니다.

<a href="https://github.com/LeonardLeroy/poke-agents/graphs/contributors"><img src="https://contrib.rocks/image?repo=LeonardLeroy/poke-agents" alt="Contributors"></a>

## 법적 고지

이 프로젝트는 비공식 팬 프로젝트이며 Nintendo, Creatures Inc., GAME FREAK inc., The Pokémon Company와
제휴 관계가 없으며, 해당 기업의 공식 승인을 받지 않았습니다. Pokémon 및 Pokémon 캐릭터의 이름은
각 권리자의 상표입니다.

이 저장소에는 포켓몬 아트워크가 저장되어 있지 않습니다. 스프라이트는
[PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) 커뮤니티 프로젝트에서 가져오며, 해당 프로젝트의
라이선스(CC BY-NC 4.0)를 그대로 따릅니다. 따라서 이 확장 프로그램은 앞으로도 무료로 제공됩니다.
스프라이트는 실행 시 [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites)에서 다운로드합니다.
이 미러 저장소는 매주 동기화되며, 이용할 수 없는 경우 원본 Sprite Collab에서 직접 다운로드합니다.
모든 스프라이트 제작자의 이름은 [CREDITS.md](CREDITS.md)에 명시되어 있습니다.
연구소 배경은 자체 제작한 오리지널 픽셀 아트입니다. 소스 코드는 MIT 라이선스로 배포됩니다.
