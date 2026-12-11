<h1 align="center">Poke Agents</h1>

<p align="center">
  <a href="README.md">🇬🇧 English</a> · <a href="README.fr.md">🇫🇷 Français</a> · <a href="README.es.md">🇪🇸 Español</a> · <a href="README.de.md">🇩🇪 Deutsch</a> · <a href="README.pt-BR.md">🇧🇷 Português</a> · <a href="README.ja.md">🇯🇵 日本語</a> · <b>🇰🇷 한국어</b> · <a href="README.zh-CN.md">🇨🇳 简体中文</a>
</p>

<p align="center">
  여러분의 코딩 에이전트가 VS Code 속 작은 연구소에서 일하는 픽셀 포켓몬이 됩니다.
</p>

<p align="center">
  <a href="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/LeonardLeroy/poke-agents/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://marketplace.visualstudio.com/items?itemName=LeonardLeroy.poke-agents"><img alt="VS Marketplace version" src="https://badgen.net/vs-marketplace/v/LeonardLeroy.poke-agents"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <a href="https://discord.gg/rjkrThThhT"><img alt="Discord" src="https://img.shields.io/badge/Discord-%EC%97%B0%EA%B5%AC%EC%86%8C%EC%97%90%20%ED%95%A9%EB%A5%98%ED%95%98%EA%B8%B0-5865F2?logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/lab-eevee.gif?v=4" alt="이브이와 그 진화형들이 서브 에이전트로 나뉘어 작업대 사이를 오가는 모습" width="860">
</p>

에이전트 세션 하나하나가 포켓몬이 됩니다. 작업을 위임하면 서브 에이전트로 나뉘어 읽을 때는
책장으로, 쓸 때는 책상으로, 명령을 실행할 때는 서버 랙으로 걸어갑니다. 누가 무엇을 하는지,
누가 여러분을 기다리는지 한눈에 볼 수 있어요.

**실시간으로 지켜보세요.** **Watch live** 버튼을 누르면 코드 옆에 탭이 열리고, 작업 중인 에이전트를 따라갑니다. 읽는 파일, diff로 표시되는 수정 내용, 터미널에서 실행하는 명령과 그 출력, 웹 검색 결과와 읽는 페이지까지 볼 수 있어요.

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/live-view.gif?v=1" alt="에이전트를 따라가는 실시간 보기: 웹 검색, diff로 표시된 파일 수정, 그리고 터미널에서 실패하는 테스트 실행" width="860">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="숲속 캠프" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="해변" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="동굴" width="200">
  <img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="눈 덮인 산장" width="200">
</p>

## 설치

1. **Poke Agents**를
   [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=leonardleroy.poke-agents)나
   확장 보기(`poke agents` 검색)에서 설치하거나, 다음 명령을 실행합니다.
   ```sh
   code --install-extension leonardleroy.poke-agents
   ```
2. 아래쪽 패널에서 터미널 옆에 있는 **Poke Agents** 탭을 엽니다(또는 명령 팔레트에서
   `Poke Agents: Show Lab`을 실행합니다).
3. 이 작업 영역에서 에이전트를 시작하면 연구소로 걸어 들어옵니다.

Windows, macOS, Linux, Cursor, VSCodium은 [설치 가이드](docs/INSTALL.md)(영어)를 참고하세요.

## 지원 도구

`~/.<tool>/projects`에 JSONL 트랜스크립트를 저장하는 에이전트 CLI라면 모두 지원합니다. 터미널에서
실행하든, 에디터 사이드 패널이나 데스크톱 앱에서 실행하든 모두 같은 파일을 쓰기 때문이에요. 다른
폴더는 `pokeAgents.sessionRoots`로 추가할 수 있습니다.

다음으로 지원할 예정이며, 도움을 환영합니다: [Codex CLI](https://github.com/LeonardLeroy/poke-agents/issues/89),
[Gemini CLI](https://github.com/LeonardLeroy/poke-agents/issues/90),
[Copilot 에이전트 모드](https://github.com/LeonardLeroy/poke-agents/issues/91),
[Cursor](https://github.com/LeonardLeroy/poke-agents/issues/92).

## 기능

가구 하나하나가 작업대입니다. 읽기는 **서재**, 쓰기는 **책상**, 명령 실행은 **서버 랙**, 검색은
**지도 테이블**, 웹 탐색은 **라디오**, 그 밖의 도구는 **작업대**, 에이전트가 여러분을 기다릴 때는
**안내 데스크**, 위임은 **텔레포터**, 잠잘 때는 **쿠션**을 사용합니다.

**포켓몬을 클릭**하면 따라갈 수 있어요. 작업 내용, 할 일 목록, 수정한 파일, 최근 행동, 토큰, 모델, 브랜치를 보여 줍니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/details.png?v=2" alt="선택한 에이전트의 상세 카드">

**살아 있는 연구소.** 낮과 밤은 여러분의 시계를 따르고, 해가 지면 램프가 켜지며, 오류가 쌓이면 비가 내리고 테스트가 통과하면 해가 뜹니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/day.png?v=2" alt="낮의 연구소에서 일하는 서브 에이전트들">

**백그라운드 작업을 위한 지하실.** 개발 서버, 모니터, 오래 걸리는 명령이 아래층 기계에서 실행되며, 누가 시작했는지도 표시됩니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/basement.png?v=2" alt="백그라운드 작업이 돌아가는 지하실">

**1025종, 레벨, 그리고 포켓몬 도감.** 에이전트마다 원하는 종, 알로라의 모습, 가라르의 모습, 히스이의 모습, 팔데아의 모습, 색이 다른 포켓몬(이로치), 닉네임을 고를 수 있어요. 서브 에이전트는 같은 진화 계열에서 나오고, 포켓몬은 일하면서 레벨이 오르고 진화합니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/picker.png?v=2" alt="포켓몬 종 선택 화면">

**연구소를 꾸며 보세요.** 가구를 옮기고, 돌리고, 추가하거나 치우고, 바닥을 칠하고, 배치를 JSON으로 공유할 수 있습니다.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/editor.png?v=2" alt="배치 편집기">

**모든 설정을 클릭 한 번으로.** ⚙ 패널에서 등장 효과, 세대, 타입, 조명, 날씨, 언어(영어, 프랑스어, 스페인어) 등을 실시간으로 바꿀 수 있어요.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/settings.png?v=2" alt="설정 패널">

그 밖에도 내보낼 수 있는 **세션 통계**, 터미널에서 새 에이전트를
실행하는 **+** 버튼, 활동 말풍선, 지닌 물건,
정확한 "기다리는 중" 알림을 위한 선택형 CLI 훅이 있습니다.
자세한 내용은 [사용 가이드](docs/USAGE.md)(영어)에 모두 있어요.

## 장면

연구소가 취향이 아니신가요? 배치 편집기(✎)를 열고 다른 **Scene**을 고르면 팀이 숲속 캠프, 해변,
동굴, 눈 덮인 산장으로 이동합니다. 모든 장면에는 작업대가 전부 있고, 장면마다 배치가 따로
저장됩니다. 연구소는 실제 계절을 따르며, 장면 바로 아래에서 계절을 직접 고를 수도 있어요.

**숲속 캠프**: 모닥불, 텐트, 전나무, 침낭.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-forest.png?v=2" alt="숲속 캠프">

**해변**: 티키 횃불, 야자수, 파라솔, 수건.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-beach.png?v=2" alt="해변">

**동굴**: 랜턴과 빛나는 수정.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-cave.png?v=2" alt="동굴">

**눈 덮인 산장**: 벽난로와 눈 쌓인 전나무.

<img src="https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/screenshots/scene-snow.png?v=2" alt="눈 덮인 산장">

## 도움말

뭔가 이상한가요? [문제 해결 가이드](docs/TROUBLESHOOTING.md)(영어)에 알려진 문제와 해결 방법이
정리되어 있습니다. 거기에 없다면 [Discord](https://discord.gg/rjkrThThhT)에서 물어보세요.

## 커뮤니티

[Poke Agents Discord](https://discord.gg/rjkrThThhT)에 참여해서 여러분의 연구소를 자랑하고, 색이 다른 포켓몬을
공유하고, 도움을 요청하거나 아이디어를 제안해 주세요. Discord에서는 영어와 프랑스어를 사용하지만,
한국어 사용자도 언제나 환영합니다.

스프라이트는 별도 저장소인
[poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites)에 있습니다. PMD Sprite Collab을
매주 미러링하는 저장소로, 원본 소스가 사라지더라도 연구소가 계속 동작하도록 해 줍니다.

## 기여하기

아이디어, 버그 제보, pull request 모두 환영합니다. [CONTRIBUTING.md](CONTRIBUTING.md)(영어)와
[good first issues](https://github.com/LeonardLeroy/poke-agents/labels/good%20first%20issue)부터 시작해 보세요.
9개 세대가 모두 들어 있으며, 앞으로의 계획은 [issues](https://github.com/LeonardLeroy/poke-agents/issues)에서
확인할 수 있습니다.

## 법적 고지

이 프로젝트는 비공식 팬 프로젝트이며 Nintendo, Creatures Inc., GAME FREAK inc., The Pokémon Company와
제휴 관계가 없고 이들의 승인을 받지 않았습니다. Pokémon 및 Pokémon 캐릭터 이름은 각 소유자의
상표입니다.

이 저장소에는 Pokémon 아트워크가 저장되어 있지 않습니다. 스프라이트는
[PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) 커뮤니티 프로젝트에서 가져오며, 해당 프로젝트의
라이선스(CC BY-NC 4.0)를 그대로 따릅니다. 따라서 이 확장은 앞으로도 계속 무료입니다. 스프라이트는 실행 시점에
매주 동기화되는 미러인 [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites)에서 내려받으며,
Sprite Collab 자체를 대체 경로로 사용합니다. 모든 스프라이트 아티스트는
[CREDITS.md](CREDITS.md)에 기재되어 있습니다. 연구소 배경은 오리지널 픽셀 아트입니다.
소스 코드는 MIT 라이선스로 배포됩니다.
