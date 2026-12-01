# Telegram Web K 기능 제안

[확장 12페이지 한영 리뷰 덱 (HTML, 인쇄 가능)](deck/Telegram-Design-Review-Expanded-KO-EN.html) · [통합 검토 안내](review/REVIEW_START_KO_EN.md) · [제품·디자인 명세](review/PRODUCT_DESIGN_CONTRACT_KO_EN.md)

[체험판과 소스 내려받기](https://github.com/minikwave/telegram-webk-design-proposals/archive/refs/heads/review/design-lab-20261201.zip) · [English](README.md)

[한국어·영어 종합 영상](media/three-proposals-ko-en.mp4) · [한영 소개 덱 PDF](deck/Telegram-Design-Review-KO-EN.pdf)

![같은 파일이 선택된 화면을 담은 한영 소개 덱 표지](media/deck-cover.png)

ZIP을 풀고 `index_ko.html`을 여세요. 각 기능에서 **직접 체험**을 누르면 한국어 화면이 열립니다. 같은 페이지에서 영어 영상과 언어별 스크린샷도 볼 수 있습니다.

| 제안 | 체험할 동작 |
| --- | --- |
| 비즈니스 봇 권한 검토 | 해제 확인 중 권한이 바뀌면 요청을 멈춥니다. 새로고침해 대상 채팅과 권한의 변화를 확인하세요. |
| 개인 주제 보기 | 같은 검색어로 다른 주제까지 찾아보세요. PDF 원문을 연 뒤 같은 검색 결과로 돌아올 수 있습니다. |
| 메시지 후속 작업 | 메시지를 개인 작업으로 저장하세요. 날짜를 바로잡거나 비워 두고, 완료한 작업을 다시 열어 원문으로 돌아가세요. |

화면과 영상은 실제 Web K 컴포넌트를 예시 데이터로 실행해 촬영했습니다. 실계정 메시지와 실제 비즈니스 봇의 서버 동작은 추가 검증이 필요합니다. [빌드와 검사 기록](checks/build-results.json) · [기준 커밋과 패치 적용법](README.md#apply-the-code)

[Windows 설치형 부록](desktop/README.md)에서 별도로 빌드한 Qt판의 소스 패치, 세 가지 수정 화면과 검수 기록을 볼 수 있습니다.

Windows 전체 테스트 8,696개 중 8,633개 통과, 0개 실패, 63개 건너뜀. 이전에 실패한 12개는 모두 통과했고, 해당 파일 7개의 테스트 79개도 기본 제한 시간으로 통과했습니다. 이 집계에는 병렬 실행에서 60초 준비 제한에 걸린 파일 3개를 워커 1개로 재실행한 결과(통과 49, 실패 0, 미실행 0)가 포함됩니다. 첫 병렬 실행 자체의 통과 수는 8,584개입니다. [원인과 수정 내역](checks/WINDOWS_12_FIXES_KO.md) · [브라우저 검수 상태](checks/firefox-edge-status.json)

최신 Edge 검수에서는 Windows의 격리된 loopback 환경에서 한국어 예시 데이터 기반 세 기능이 통과했습니다. Firefox는 기능 검수 미완료이며, 실계정 및 실제 비즈니스 봇 검증도 아직 남아 있습니다. 기존 빌드 JSON의 Edge 결과는 이전 시점 기록으로 보존했습니다. [최신 브라우저 결과](checks/firefox-edge-status.json)
