# Telegram Web K 기능 제안

[체험판과 소스 내려받기](https://github.com/minikwave/telegram-webk-design-proposals/archive/refs/heads/main.zip) · [English](README.md)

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

Windows 전체 테스트 결과는 통과 8,621개, 실패 12개, 건너뜀 63개입니다. 테스트 시작 단계에서 실패한 파일은 0개입니다. [남은 실패 파일과 집계](checks/windows-suite.json)
