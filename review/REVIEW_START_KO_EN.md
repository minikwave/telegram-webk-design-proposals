# Review and release integration / 통합 검토 안내

**Independent proposals — 2026-12-01.** Baseline: `53ef6c7931260ca046f73fc26f12f158ae60800d`. This branch preserves the current working source, latest original PDF, three recut films and recorded evidence. It adds a refreshed expanded deck, interaction contract and evidence summary. No feature implementation changes or new test runs are claimed.

## Start here / 먼저 열기
| Material | Purpose |
|---|---|
| [English demos](../index.html) · [한국어 체험](../index_ko.html) | Try the three local synthetic flows |
| [Current original PDF](../deck/Telegram-Design-Review-KO-EN.pdf) | Short visual submission |
| [Expanded review](../deck/Telegram-Design-Review-Expanded-KO-EN.html) | 12-page bilingual product narrative; printable HTML, print validation pending |
| [46.64-second film](../media/three-proposals-ko-en.mp4) | Recorded demos with native Firefox closing stills |
| [Product & interaction contract](PRODUCT_DESIGN_CONTRACT_KO_EN.md) | Feature and design acceptance criteria |
| [Evidence summary](../checks/release-evidence.json) | Reconcile historical build and latest browser evidence |
| [Desktop appendix](../desktop/README.md) | Separate instrumented Qt port |
| [Reproduce](../README.md#apply-the-code) | Pinned upstream and GPL patches |

## Three independent user benefits / 세 가지 사용자 가치
- Personal topics — search a bounded current-chat sample by filename/preview, expand topic filter, open original and restore context.
- Message follow-ups — save a private source-linked task, recover from an invalid optional date, complete/reopen, return to source.
- Business bot access — compare same-bot rights and recipients, recheck before disconnect, block stale fixture writes, show unknown outcome honestly.

Use the existing Telegram navigation and theme. Black/Cobalt is the presentation identity, not a mandatory in-client brand. No external product dependency, cross-chat data transfer or automatic financial action. Separate research prototypes are outside this submission; do not merge them into native client patches.

## Evidence hierarchy / 검증 우선순위
Use `checks/firefox-edge-status.json` for current browser outcomes, `checks/build-results.json` for the earlier build and test records, and `checks/film-verification.json` for the current film. Earlier failed browser launches are historical: ordinary-desktop Firefox 161 and Windows Edge 158 passed three synthetic flows; the restricted automation startup failure remains. Live Telegram account and bot testing is not established. The 8,633 Windows passes include serial reruns; 63 skipped. The 152 feature tests are not added to the full-suite total. No server atomicity guarantee or official acceptance claim.

## Next release gates / 남은 검증
1. Dedicated authorized accounts and disposable business bot: deleted/protected source, account switching/logout, real readback, stale confirmation; no financial actions.
2. Keyboard and screen-reader, RTL, large text, real mobile browser and storage policy. Preserve task drafts, sample limits and no-reminder semantics.
3. Verify all relative links, screenshots, captions, print page boundaries and clean offline archive extraction before submission.
4. Confirm submission requirements through the official channel independently; no automatic submission or publication claim.

## Proposed short submission text / 제출용 문안
Three feature proposals for Telegram Web K: Personal Topics helps people rediscover files and messages without losing their place; Message Follow-ups keeps private tasks linked to their original messages; Business Bot Access helps people understand permission changes and stops outdated disconnect requests in the tested flows. Working Web K demos, a separate Windows Qt appendix, GPL source patches, bilingual films and documented synthetic browser checks are included. Authenticated account and live bot integration remain unverified.
