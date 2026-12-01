# Firefox·Edge에서 세 기능 열기

1번 ZIP을 모두 풀고 `WebK/index_ko.html`을 여세요. 브라우저에 이미 타임아웃 화면이 떠 있다면 주소창에서 **Ctrl+O**를 눌러 이 파일을 선택하세요. 세 기능의 **직접 체험** 버튼은 로컬 HTML을 엽니다. 로그인, 인터넷 연결, 임시 웹 서버가 필요하지 않습니다.

브라우저를 지정해 열려면 `Windows-Browser-QA/Open_Firefox_Offline.cmd` 또는 `Open_Edge_Offline.cmd`를 더블클릭하세요. Firefox 실행기는 같은 ZIP에 들어 있는 브라우저와 전용 검토 프로필을 사용합니다. 두 실행기 모두 디스크에 있는 한국어 시작 페이지를 엽니다.

포함된 Firefox는 Playwright 1.65.2에 대응하는 검수용 Firefox Nightly 159.0입니다. 기본 브라우저 설치나 기본 앱 연결을 변경하지 않습니다. 검수용 브라우저 빌드의 변경점은 [Playwright Firefox 패치](https://github.com/microsoft/playwright/tree/v1.65.2/browser_patches/firefox)에서, 브라우저 라이선스는 해당 Firefox에서 `about:license`를 열어 확인할 수 있습니다.

## 실제 브라우저 자동 검사

64비트 Python 3.13이 있는 Windows에서 `WebK/RUN_BROWSER_CHECK.cmd`를 실행하세요. 설치된 Microsoft Edge와 1번 ZIP 안의 Playwright 전용 Firefox를 각각 새 임시 프로필로 실행합니다. Firefox를 기본 브라우저로 설치할 필요가 없습니다. 브라우저는 화면을 표시하지 않는 모드에서 실제 페이지를 렌더링합니다. 프로그램과 Firefox 파일은 `Windows-Browser-QA/runtime`에 있습니다.

각 브라우저에서 영어 밝은 테마 480px, 한국어 어두운 테마 320px, 영어 어두운 테마 1280px로 다음 동작을 확인합니다.

| 기능 | 확인할 동작 |
|---|---|
| 개인 주제 보기 | PDF 파일명과 다운로드 내용을 확인하고 원문에서 같은 검색어·같은 결과·키보드 포커스로 돌아옵니다. |
| 메시지 후속 작업 | 작업을 완료하고 새로고침한 뒤 다시 열어 원문 메시지에 포커스가 돌아오는지 확인합니다. |
| 비즈니스 봇 권한 검토 | 오래된 확인의 쓰기 0회, 변경이 없는 대조 사례의 쓰기 1회, 추가·회수된 권한이 표시되는지 확인합니다. |

결과는 `WebK` 옆 `Browser-Results/실행시각`에 저장됩니다. 브라우저별 PNG 9장, 버전과 동작을 담은 JSON, 실행 로그가 남습니다. `summary.json`의 `passed`가 두 브라우저 모두 `true`면 통과입니다. 창이나 프로필을 열지 못한 경우에도 다른 브라우저의 검사를 계속합니다.

공개 GitHub 검토본에는 검사 스크립트가 있습니다. Python용 Playwright 1.65.2와 해당 Firefox 런타임을 별도로 준비한 환경에서는 README의 브라우저별 명령을 사용할 수 있습니다. [Playwright 브라우저 안내](https://playwright.dev/python/docs/browsers)
