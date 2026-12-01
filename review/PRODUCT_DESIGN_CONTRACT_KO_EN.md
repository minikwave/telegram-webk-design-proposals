# Telegram Design Lab — Product & interaction contract / 제품·디자인 명세
2026-12-01 · independent proposal · review draft

This supplement applies to the three current Web K proposals and the separately instrumented Qt port. It is not an official Telegram release. Existing patches remain the implementation source; this document adds acceptance criteria and does not claim new features were implemented.

## 1. Product boundaries / 제품 경계
| Public label | Internal module | Entry point | Core outcome |
|---|---|---|---|
| Personal topics / 개인 주제 | TopicLens | Existing group search | Find a message/file, open original, return |
| Message follow-ups / 메시지 후속 작업 | Sourcebound | Existing message context menu, follow-up view | Private task with source reference |
| Business bot access / 비즈니스 봇 권한 | AuthorityLens | Connected business bot settings | Inspect changed rights, revalidate before disconnect |

Do not introduce a mandatory global tab, replace native Telegram search or menus, change shared group Topics, or couple these proposals to unrelated products. No wallet, payment, or third-party service dependency. The topic-to-follow-up connection is a convenience, not an automatic task generator.

## 2. Feature acceptance contracts / 기능 합격 기준
### Personal topics
- Search selected chat only within the disclosed maximum 500 distinct message IDs; no claim of complete history. Keep native search available.
- Show filename (including captionless attachments), author/date when available, source type, and clear bounded coverage. Distinguish no match from inaccessible or partial results. Widen topic filter without erasing query.
- Preserve selected message, query, filters, page and focus when returning; current return record is short-lived (5 minutes), scoped to account and peer. Clear on expiry, account switch/logout, rights loss, history flush or unrelated navigation. Do not bypass protected content.
- Personal view/filter stays private. Any cross-chat analysis belongs to separate opt-in research, not the submitted current-chat feature.
- Acceptance: file match; topic recovery; original opened; same result focused; no private data exported; keyboard and 320px narrow viewport.

### Message follow-ups
- User-authored title (max 140 chars); optional date, no reminder claim; open/done state, original native message reference, max 500 tasks in current Web K store.
- Retain title when date invalid; allow no due date; do not roll date silently. Today/tomorrow must follow local calendar and DST.
- Session/tab storage by default, device storage opt-in where storage and locking are available. Explicitly explain retention and clearing. Do not claim sync or encryption beyond the host.
- Recover gracefully if source deleted/unavailable or account changed; preserve original reference on edit; detect stale edits. No automatic export of message contents.
- Acceptance: create, invalid date recovery, complete/reopen, original navigation, reload in same tab, permission loss, device-storage unavailable and lock contention.

### Business bot access
- Review current connected bot and known rights; distinguish current rights, added and removed rights, and chat recipient selection changes even if broad scope stays same.
- Compare only last verified review for same bot; repeat read clears markers. Switching bot invalidates prior review. Missing/unknown rights are not revoked rights.
- Revalidate before disconnect at UI and manager layers, block stale confirmation and duplicated request. Re-read server state to communicate result. Timeout is unknown, not guaranteed failure; keep in-flight guard until dispatched promise settles.
- Client read and server write are separate: do not claim atomic compare-and-swap or elimination of server race.
- Acceptance: no bot, changed rights, changed recipients, replaced bot, failed read, timeout, unchanged confirmation exactly one fixture write, stale confirmation zero fixture writes. Live test only with authorized dedicated account and disposable bot.

## 3. Design language / 디자인 시스템
Presentation brand (existing index colors): Ink #05060A, Cobalt #1844D8, Action #2558ED, Paper #F7F9FF, Link #A6C5FF, Muted #AEBBD7. Use only in review hub, slides and optional separately selectable theme. No official Telegram endorsement or logo implication.

Native client: prefer host variables and native components, light/dark/system theme, contextual dialog/menu, locale-aware dates and language. Suggested spacing 4/8/12/16/24/32 px, controls aim for 44px touch targets, body 14–16px, section 18–20px, visible focus, reduced motion and forced colors. These are acceptance targets, not measured accessibility conformance. Keep labels alongside color: Added / Removed / Unknown / Stopped / Done. Never encode status by color alone. Test 320/360/390/480/768/1280/1440 widths, keyboard navigation, RTL and large text; untested widths and RTL remain open.

## 4. Bilingual UX writing / 문구
| Situation | EN | KO |
|---|---|---|
| bounded results | Showing matches in sampled messages | 표본 메시지에서 일치 항목을 표시합니다 |
| no current-topic match | Search all topics with this term | 같은 검색어로 전체 주제 보기 |
| source restored | Back to search results | 검색 결과로 돌아가기 |
| missing source | Original message unavailable | 원문 메시지를 열 수 없습니다 |
| optional date | Due date (optional · no reminder) | 기한 (선택 · 알림 없음) |
| date recovery | Enter a complete date, or choose No due date. | 날짜를 완성하거나 ‘기한 없음’을 선택하세요. |
| stale review | Disconnect stopped. Bot access changed during review. | 연결 해제를 중단했습니다. 검토 중 봇 권한이 바뀌었습니다. |
| unknown result | Could not confirm the result. Refresh to check. | 결과를 확인하지 못했습니다. 새로고침해 확인하세요. |

Proposed copy variants above must be reconciled with actual localization keys before code changes. Maintain plain language, no unsupported success or security guarantee.

## 5. Verification and next gates / 검증
Keep synthetic fixtures, full bundle smoke, instrumented Qt, and authenticated live E2E separate. Windows Firefox 161, Edge 158 and Linux Firefox 160 now have synthetic feature receipts (see current browser-status evidence). The restricted Windows automation startup probe is still unresolved. Required follow-up: authorized account switching / protected chat / deleted source / business bot readback, device storage behavior, native build, screen-reader and RTL checks. Preserve GPL v3, upstream notices, patch preimages and reproducible steps. Do not merge unrelated private implementation into GPL client source.

Evidence: [normalized release evidence](../checks/release-evidence.json), [film](../checks/film-verification.json), [build](../checks/build-results.json), [browser status](../checks/firefox-edge-status.json), [recorded results](../checks/recorded-results.json), [Qt](../desktop/README.md). Review deck: [expanded HTML](../deck/Telegram-Design-Review-Expanded-KO-EN.html).