# Firefox·Edge에서 세 기능 열기

1번 ZIP을 풀고 Firefox 또는 Edge에서 **Ctrl+O**를 누른 뒤 `WebK/checks/CHECK_BROWSERS.html`을 선택하세요. 파일을 여는 즉시 현재 브라우저에서 예시 대화와 봇을 사용해 세 기능을 검사합니다. 타임아웃이 떴던 창에서도 같은 방법으로 열 수 있습니다. 이 경로는 로컬 서버, 인터넷, 로그인, Python 설치 없이 동작합니다.

화면에 **3/3 통과** 또는 실패한 기능·단계가 표시됩니다. **결과 저장 (.json)**을 누르면 브라우저 정보와 단계별 결과를 받을 수 있습니다. 기능 이름을 누르면 마지막 화면을 살펴볼 수 있습니다. 다운로드한 결과는 해당 브라우저에서 수행한 예시 데이터 검사 기록입니다. 영상, 소개 덱, 한영 수동 체험은 `WebK/index_ko.html`에서 엽니다.

브라우저를 지정해 열려면 `Windows-Browser-QA/Open_Firefox_Offline.cmd` 또는 `Open_Edge_Offline.cmd`를 더블클릭하세요. Firefox 실행기는 기본 설치 경로에서 Firefox를 찾고, 발견되지 않으면 ZIP에 포함된 Firefox를 엽니다. 새 검토 프로필을 만들어 사용합니다. 두 실행기 모두 위 검사 파일을 엽니다.

포함된 Firefox는 Playwright 1.65.2에 대응하는 검수용 Firefox Nightly 159.0입니다. 기본 브라우저 설치나 기본 앱 연결을 변경하지 않습니다. 검수용 브라우저 빌드의 변경점은 [Playwright Firefox 패치](https://github.com/microsoft/playwright/tree/v1.65.2/browser_patches/firefox)에서, 브라우저 라이선스는 해당 Firefox에서 `about:license`를 열어 확인할 수 있습니다.

## 실제 브라우저 자동 검사

Firefox의 두 브라우저 언어 설정에서 촬영한 화면과 실행 기록은 별도 페이지에 모았습니다. 각 기록에 실행 운영체제, 화면 크기, 검색 복귀, 작업 완료 유지 및 봇 해제 요청 횟수가 표시됩니다. [Firefox 검사 화면과 기록](firefox-screens/index_ko.html)

이 PC의 설치형 Edge 158.0.4370.45에서 한국어 예시 대화의 세 동작을 통과했습니다. 브라우저의 실제 시간으로 단계별 결과를 받은 뒤 촬영했습니다. [개인 주제 보기](edge-screens/topics.png) · [메시지 후속 작업](edge-screens/follow.png) · [봇 권한 검토](edge-screens/bot.png) · [검사 환경과 결과](firefox-edge-status.json)

64비트 Python 3.13이 있는 Windows에서 `WebK/RUN_BROWSER_CHECK.cmd`를 실행하세요. 설치된 Microsoft Edge와 1번 ZIP 안의 Playwright 전용 Firefox를 각각 새 임시 프로필로 실행합니다. Firefox를 기본 브라우저로 설치할 필요가 없습니다. 브라우저는 화면을 표시하지 않는 모드에서 실제 페이지를 렌더링합니다. 프로그램과 Firefox 파일은 `Windows-Browser-QA/runtime`에 있습니다.

각 브라우저에서 영어 밝은 테마 480px, 한국어 어두운 테마 320px, 영어 어두운 테마 1280px로 다음 동작을 확인합니다.

| 기능 | 확인할 동작 |
|---|---|
| 개인 주제 보기 | PDF 파일명과 다운로드 내용을 확인하고 원문에서 같은 검색어·같은 결과·키보드 포커스로 돌아옵니다. |
| 메시지 후속 작업 | 작업을 완료하고 새로고침한 뒤 다시 열어 원문 메시지에 포커스가 돌아오는지 확인합니다. |
| 비즈니스 봇 권한 검토 | 오래된 확인의 쓰기 0회, 변경이 없는 대조 사례의 쓰기 1회, 추가·회수된 권한이 표시되는지 확인합니다. |

결과는 `WebK` 옆 `Browser-Results/실행시각`에 저장됩니다. 브라우저별 PNG 9장, 버전과 동작을 담은 JSON, 실행 로그가 남습니다. `summary.json`의 `passed`가 두 브라우저 모두 `true`면 통과입니다. 창이나 프로필을 열지 못한 경우에도 다른 브라우저의 검사를 계속합니다.

실패하면 `last_step`을 확인하세요. `browser launch`는 브라우저 시작, `browser context`는 검사 탭 준비 단계입니다. 기능 이름이 있으면 해당 언어·너비·테마에서 마지막으로 열린 기능을 가리킵니다.

공개 GitHub 검토본에는 검사 스크립트가 있습니다. Python용 Playwright 1.65.2와 해당 Firefox 런타임을 별도로 준비한 환경에서는 README의 브라우저별 명령을 사용할 수 있습니다. [Playwright 브라우저 안내](https://playwright.dev/python/docs/browsers)

## 500 × 874 영문 화면과 Windows Firefox 시작 진단

일반 Windows 바탕화면에서 실행한 Firefox 161과 Windows용 Edge 158에서 세 기능을 검증했습니다. 기본 갤러리에는 Firefox 161이 예시 대화에서 촬영한 영문 500 × 874 화면 세 장과 동작 기록이 있습니다. Linux용 Firefox 160의 비교 화면도 갤러리에서 열 수 있습니다. 봇이 그대로인 대조 사례에서 해제 요청은 1회, 권한이 바뀐 경우는 0회였습니다. [영문 화면과 동작 기록](firefox-screens/index_ko.html)

Windows의 자동 실행 환경에서 Mozilla 정식판 161.0(64비트)과 ESR 153.8.0(32비트)을 각각 새 프로필로 열었습니다. 한 줄짜리 로컬 HTML에서도 두 브라우저 모두 설정 파일을 만든 뒤 종료 코드 1로 끝났습니다. 두 크래시 덤프의 예외 코드는 0xC0000005였습니다. 정식판은 보호된 자식 프로세스를 시작하는 SpawnTarget에서, ESR은 대체 데스크톱의 무결성 수준을 처리하는 UpdateDesktopIntegrity에서 멈췄습니다. 실행 프로세스의 AppContainer 토큰과 Windows 작업 개체 소속을 확인했습니다. 일반 Windows 사용자 세션에서는 정식판 161이 시작됐고 세 기능이 모두 통과했습니다. 관리 환경에서 실패를 일으킨 정확한 Windows 호출은 미확인입니다. [진단 기록](firefox-edge-status.json)

일반 Windows 데스크톱에서 1번 ZIP을 푼 후 `WebK/checks/RUN_FIREFOX_SCREENS.cmd`를 실행하면 임시 프로필로 같은 영문 검사를 수행합니다. Python 3.10 이상이 필요합니다. 실행기는 `py -3`가 실제로 동작하는지 확인한 뒤, 실패하면 PATH의 `python`을 검사해 사용합니다. 설치된 Firefox를 먼저 찾고, 없으면 1번 ZIP에 들어 있는 브라우저를 엽니다. 결과는 `Browser-Results/Firefox-Screens-…`의 `interaction.json`과 `english-sheet.png`에 남습니다. 시작 실패는 `failure.json`과 `launch.log`에서 확인할 수 있습니다.
