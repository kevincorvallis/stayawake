<p align="center"><img src="assets/icon.png" width="96" alt=""></p>
<h1 align="center">Stay Awake · 잠자기 방지</h1>
<p align="center"><strong>화면은 꺼도 Mac은 계속 일해요.</strong></p>
<p align="center"><a href="README.md">English</a> · <a href="https://github.com/kevincorvallis/stayawake/releases/tag/v0.9.0">출시 안내</a> · <a href="LICENSE">MIT 라이선스</a></p>

![달빛이 비치는 호숫가에서 노트북 옆에 잠든 여우](assets/fox-by-the-lake.png)

파일을 내려받거나 동영상을 내보낼 때 밤새 화면을 켜 둘 필요가 없어요. Mac 메뉴 막대에서 타이머를 켜고 화면만 끄세요. 누구나 무료로 쓸 수 있는 오픈 소스 앱이에요. 광고나 구독, 회원 가입도 없어요.

### [Mac용 미리 보기 버전 0.9.0 다운로드](https://github.com/kevincorvallis/stayawake/releases/download/v0.9.0/Stay-Awake-0.9.0-macOS.zip)

**Apple 공증을 받은 미리 보기 버전이에요.** Gatekeeper 검사도 통과했어요. 먼저 덮개를 열고 써 보세요. 덮개를 닫고 쓰는 기능은 실제 기기에서 더 확인해야 해요.

macOS 13 이상을 쓰는 Apple Silicon Mac과 Intel Mac용으로 만들었어요. macOS 26을 쓰는 Apple Silicon Mac에서 테스트했어요.

1. Finder에서 ZIP 파일을 여세요.
2. **Stay Awake**를 응용 프로그램 폴더로 옮기세요.
3. 앱을 열고 메뉴 막대에서 해 모양 아이콘을 찾으세요.

### 처음 써 보기

1. MacBook 덮개를 열어 두세요.
2. **타이머 시작**을 누르세요. 처음에는 2시간으로 설정돼요.
3. **지금 화면 끄기**를 누르세요. 진행 상황이 궁금하면 평소처럼 화면을 켜세요.

30분, 1시간, 2시간, 4시간 중에서 고를 수 있어요. 시간을 누르면 1분부터 24시간까지 직접 정할 수 있어요. 남은 시간은 메뉴 막대에 표시돼요. 시간이 더 필요하면 **15분 추가**, 일찍 끝내려면 **타이머 중지**를 누르세요.

<p align="center"><img src="assets/korean-dark.png" width="330" alt="다크 모드에서 실행 중인 타이머"> <img src="assets/english-light.png" width="330" alt="라이트 모드에서 2시간을 선택한 모습"></p>

<details>
<summary>타이머를 시작하고 시간을 늘린 뒤 멈추는 모습 보기</summary>

<p align="center"><img src="assets/demo.gif" width="364" alt="1분 타이머에 15분을 추가한 뒤 중지하는 모습"></p>

</details>

### 잠자기와 관리자 승인

**덮개를 열어 두는 게 기본이에요.** 타이머가 끝날 때까지 Mac이 자동으로 잠들지 않아요. 화면은 평소처럼 꺼져요. 전원 설정을 바꾸지 않아서 관리자 승인이 필요 없어요.

**덮개를 닫고 쓰는 기능은 아직 실험 중이에요.** 배터리로 쓸 때도 선택할 수 있지만 실제로 덮개를 닫은 상태에서는 아직 확인하지 못했어요. Apple이 공식적으로 안내하지 않는 설정이라 기종에 따라 작동하지 않을 수 있어요. 통풍이 잘되는 단단한 곳에 Mac을 두세요. 작동 중인 Mac을 가방에 넣지 마세요.

이 기능은 Mac 전체의 잠자기 설정을 잠시 바꿔요. macOS가 관리자 승인을 요청할 수 있어요. 타이머가 끝난 뒤 15분 안에 다시 시작하면 승인 절차를 생략할 수 있어요. 앱을 종료하면 임시 보조 프로그램도 종료돼요. 앱은 암호를 읽거나 저장하지 않아요. 상시 실행되는 서비스도 설치하지 않아요.

배터리가 방전 중이고 잔량이 10% 이하면 타이머가 멈춰요. Mac이 깨어 있어도 인터넷 연결이 끊기거나 다른 앱이 작업을 멈출 수 있어요. 덮개를 닫고 쓸 때는 다른 잠자기 방지 도구를 함께 쓰지 마세요. 같은 설정을 바꾸면 어느 앱이 바꿨는지 알 수 없어요.

### 설정 복원과 앱 삭제

타이머를 멈추거나 앱을 종료하면 잠자기 방지가 풀려요. 다른 앱이 Mac을 계속 깨어 있게 할 수도 있어요. 앱이 갑자기 종료되면 보조 프로그램이 설정 복원을 시도해요. 보조 프로그램을 강제로 종료하거나 전원이 끊기면 설정이 남을 수 있어요.

1. 다른 타이머를 멈추고 앱에 경고가 있는지 확인하세요.
2. **다시 복원하기**가 보이면 누르세요.
3. 경고가 계속 뜨면 관리자에게 아래 절차를 확인해 달라고 하세요.

<details>
<summary>관리자용 복원 방법</summary>

터미널에서 `pmset -g`를 실행하세요. `SleepDisabled 1`은 Mac 전체에서 잠자기를 막고 있다는 뜻이에요. 누가 설정했는지는 알 수 없어요.

Stay Awake가 남긴 설정이고 다른 앱에 필요하지 않다고 확인한 경우에만 `sudo pmset -a disablesleep 0`을 실행하세요. `pmset -g`로 다시 확인하세요. 모든 타이머를 종료해도 다른 세션이 사용 중이라는 경고가 뜨면 Mac을 재시동하세요.

</details>

앱을 삭제하려면 타이머를 멈추고 앱을 종료한 뒤 휴지통으로 옮기세요.

### 개인 정보와 소스 코드

언어, 시간, 덮개 설정은 이 Mac에만 저장해요. 앱은 사용 기록을 수집하지 않고 인터넷에도 접속하지 않아요.

[빌드 및 테스트 안내](DEVELOPMENT.md) · [문제 신고](https://github.com/kevincorvallis/stayawake/issues) · [MIT 라이선스](LICENSE)
