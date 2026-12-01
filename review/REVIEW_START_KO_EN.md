# Expanded review package / 확장 검토 패키지
2026-12-01. This review supplement preserves the existing public repository contents and adds a printable 12-slide bilingual HTML deck and product/design contract. It is not a new client release or a claim of submission.

## Start / 시작
1. Extract the repository ZIP. Open [index.html](../index.html) or [index_ko.html](../index_ko.html) for the three demos.
2. Open [expanded review deck](../deck/Telegram-Design-Review-Expanded-KO-EN.html) in your browser. Print / Save PDF if needed (landscape, background graphics on). The original [9-page PDF](../deck/Telegram-Design-Review-KO-EN.pdf) is unchanged.
3. Review [product and design contract](PRODUCT_DESIGN_CONTRACT_KO_EN.md).
4. Run [CHECK_BROWSERS.html](../CHECK_BROWSERS.html) and refer to [source/build instructions](../README.md), [Windows Desktop](../desktop/README.md), [browser status](../checks/firefox-edge-status.json).

## Evidence reconciliation / 검증 기록 정합화
Base commit: a00070edb881cc29cc3e96bdfea65c1976179a34.
- Windows full suite: 8,633 passed, zero failed, 63 skipped; includes serial rerun.
- Feature tests: 152 passed. Type compatibility: 47 offline tests passed. Bundle checker: 680 chunks. Production client reached isolated QR/phone sign-in, not authenticated.
- Chromium/Chrome: three configurations each (synthetic). Edge 158.0.4370.45: newer browser status records three Korean synthetic feature flows passed in isolated loopback capture, with screenshots and receipts. This supersedes earlier Edge automation-stop wording in README and build-results; original evidence preserved.
- Firefox: no completed feature receipt; local launches failed. Hosted job not assigned runner.
- Qt: instrumented Windows x64 fixture, native theme applied; ten captures, scenario log PASS. Not live account E2E.
- Authenticated account, live Business Bot, broader device/platform accessibility: unverified.
- Film lengths per build-results: bot 14.64s, topics 17.08s, follow 16.96s; bilingual overview 48.68s. Verify current submission rules independently before sending. No claim of acceptance.
- The expanded HTML deck is authored review material, not regenerated original PDF; visual print layout and link behavior have not been browser-tested in this review.

## Submission text drafts / 제출 문안 초안
**Personal topics:** Find messages and attachments by topic or filename. Expand a search without retyping, open the original message, then return to the selected result with its context intact.
**Message follow-ups:** Turn a message into a private task, add an optional due date, mark it done or reopen it, and return to the original message without losing the context.
**Business bot access:** Review a connected business bot's current chat access and permissions. See what changed, and stop an outdated disconnect request when access changes during review.

All demos use local synthetic data. The full Web K build and instrumented Desktop evidence are documented; authenticated/live integration remains to be verified. The three proposals are independent of any unrelated BWL product.