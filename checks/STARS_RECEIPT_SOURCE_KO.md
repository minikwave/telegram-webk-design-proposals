# Stars 영수증에서 원래 청구 메시지로 이동하기

Telegram Web K 검토용 패치는 판매자와의 대화에서 결제한 Stars 인보이스의 영수증을 열 때 메시지 이동 버튼을 추가한다. 버튼을 누르면 해당 채팅에서 결제 전에 보았던 상품 설명과 청구 메시지가 보인다. 현재 언어팩의 메시지 보기 문구를 사용한다.

화면에 실제로 띄운 Stars 영수증과 원래 인보이스가 같은 판매자 대화와 XTR 통화에 속하고, 인보이스에 결제 영수증 참조가 있어야 한다. 전달된 메시지, 거래내역에서 따로 연 항목, 선물, 유료방 초대, 일반 결제창은 대상에서 제외된다. 계정이 바뀌면 이전 화면의 버튼으로 이동할 수 없다.

## 재현

기준 소스는 morethanwords/tweb 커밋 `4cef169d5e1657e26440020c617f413927b50dfa`다. 해당 소스의 루트에서 제안 저장소의 패치를 적용한다. TEST는 제안 저장소의 절대 경로이고 현재 위치는 Web K 소스의 루트다.

```bash
git apply --check "$TEST/WebK-Stars-Receipt-Source.patch"
git apply "$TEST/WebK-Stars-Receipt-Source.patch"
TWEB_ROOT="$PWD" node --test "$TEST/checks/stars-receipt-source.test.mjs"
```

검토할 실제 동선은 판매자 봇의 시험 인보이스 결제, 같은 인보이스에서 영수증 열기, 메시지 보기, 상품 설명 확인 순서다. 같은 계정의 일반 Stars 거래 내역, 전달본, 계정 전환도 확인한다. 패치 적용과 선택 조건 단위 테스트 이후에 전체 Web K 빌드와 Telegram 시험 계정 브라우저 인수를 진행한다.
