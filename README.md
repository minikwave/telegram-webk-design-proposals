# Three feature proposals for Telegram Web K

Blockwave Labs · December 2026

[한국어 안내](README.ko.md) · [Download the demos and code](https://github.com/minikwave/telegram-webk-design-proposals/archive/refs/heads/main.zip)

[Watch the 47-second bilingual film](media/three-proposals-ko-en.mp4) · [Open the bilingual deck (PDF)](deck/Telegram-Design-Review-KO-EN.pdf)

![Cover of the bilingual design review with a restored file-search result](media/deck-cover.png)

Extract the ZIP and open **index.html** for English or **index_ko.html** for Korean. Choose **Try the feature** to interact with sample data. The GitHub file viewer displays HTML as source. Each proposal includes a bilingual film, screenshots in both languages and its Web K implementation.

| Proposal | Watch | Offline demo file | Core implementation |
| --- | --- | --- | --- |
| Business bot access review | [Film](media/bot.mp4) | [Demo](demo/bot.html?lang=en) | [Permission view](src/components/authorityLens/AuthorityLensUI.ts), [disconnect checks](src/components/authorityLens/businessControl.ts), [manager-side check](src/lib/appManagers/appBusinessManager.ts) |
| Personal topics | [Film](media/topics.mp4) | [Demo](demo/topics.html?lang=en&sample=document) | [Search panel](src/components/chat/topicLens/TopicLensPanel.tsx), [return position](src/components/chat/topicLens/returnPosition.ts) |
| Message follow-ups | [Film](media/follow.mp4) | [Demo](demo/follow.html?lang=en) | [Task UI](src/components/chat/sourcebound/FollowUpUI.ts), [store](src/components/chat/sourcebound/followUpStore.ts) |

| Removal stopped | Selected file on return | Recovering a due date |
| --- | --- | --- |
| [![Stopped bot removal](screenshots/bot-stopped-en.png)](screenshots/bot-stopped-en.png) | [![Restored file result](screenshots/topic-return-en.png)](screenshots/topic-return-en.png) | [![Due-date recovery](screenshots/follow-date-en.png)](screenshots/follow-date-en.png) |

Change the demo query parameter to `lang=ko` for Korean. The demos use synthetic message, account and bot data. Their UI components compile from the patched Web K source. The full client uses Telegram’s managers. Live account and business-bot integration remain unverified. This repository targets Web K.

The [Windows Desktop appendix](desktop/README.md) contains the separately built Qt port’s source patch, screenshots and scenario log.

## Apply the code

The [feature patch](WebK-Designers.patch) updates 57 files, the [type compatibility patch](WebK-Typecheck.patch) updates three, and the [Windows test patch](WebK-Windows-tests.patch) updates seven. All 67 files were checked against the applied patches. Run these commands from this review folder.

```sh
git clone https://github.com/morethanwords/tweb.git webk
git -C webk checkout --detach 4cef169d5e1657e26440020c617f413927b50dfa
git -C webk apply --check ../WebK-Designers.patch
git -C webk apply --index ../WebK-Designers.patch
git -C webk apply --index ../WebK-Typecheck.patch
git -C webk apply --index ../WebK-Windows-tests.patch
cd webk
pnpm install --frozen-lockfile
cd ..
python build_samples.py webk
```

The reviewed toolchain used Node 24 and pnpm 11.16.0 on Windows. The three entry points in the full client are group search, the message context menu, and the connected business bot’s settings. The local fixture hosts expose these changes without Telegram traffic. The [pinned upstream tree](https://github.com/morethanwords/tweb/tree/4cef169d5e1657e26440020c617f413927b50dfa) contains the rest of Web K and its build instructions.

## Reproduce the interaction checks

Run the offline packager checks before rebuilding the demos. These tests need only Python and use synthetic local build files.

```sh
python -m unittest discover -s checks -p test_make_offline.py -v
```

The checks cover UTF-8 HTML, scripts, styles and workers under a non-UTF-8 default locale, matching output bytes, and the required two-worker build shape.

Use Python with Playwright and Chromium. Recording also requires ffmpeg and ffprobe on PATH. With Playwright installed, run these commands from this review folder.

```sh
python -m playwright install chromium
python checks/review_cases.py
python checks/review_cases.py --browser chrome
python -m playwright install firefox
python checks/review_cases.py --browser firefox --evidence checks/browser-screens/firefox
python checks/review_cases.py --browser msedge --evidence checks/browser-screens/msedge
python checks/screenshot_cases.py
python checks/film_capture.py film-work
python checks/film_edit.py film-work
python checks/film_verify.py film-work
```

To rebuild the films on Windows, use Chrome, FFmpeg/ffprobe, Playwright, Pillow, OpenCV and NumPy. Each chapter combines a recording of the working Web K demo with its verified Windows Firefox 161 closing image. The master carries both English and Korean captions. [English SRT](media/three-proposals.en.srt) · [Korean SRT](media/three-proposals.ko.srt) · [Frame and caption verification](checks/film-verification.json)

[Browser regression results](checks/regression-results.json) cover English and Korean, light and dark themes, and three viewport widths.

Native Windows Firefox 161 completed all three Web K flows in an isolated headless profile launched from the ordinary Windows desktop. The gallery shows the final English product controls at 500 × 874 pixels. Windows Edge 158 and Linux Firefox 160 also passed the same synthetic flows. [English screenshots and interaction records](checks/firefox-screens/index_ko.html). [Windows browser results](checks/firefox-edge-status.json)

The production client bundled on Windows and reached its QR/phone sign-in screen. The bundle checker passed all 680 chunks. The 152 feature tests passed, including both daylight-saving transitions. The full TypeScript check now passes. The audio and widget test suites affected by the compatibility patch passed 47 tests. The live bot-photo suite requires an authenticated test account. [Build results](checks/build-results.json)

The focused browser checks cover recovery across topics, invalid and optional dates in both task editors, and recipient changes even within the same chat scope. The screenshot suite produces 16 Korean and English product captures.

The bot’s comparison uses the last verified snapshot of the same bot. Active rights and known rights lost since that review are displayed separately. A repeat read clears the change markers. Switching bots invalidates the previous review. Revalidation and the server write are separate operations, so a subsequent server-side race remains possible.

The file demo searches a bounded sample, including filenames without captions. The review restores focus to the selected message. Message follow-ups are private and use per-tab storage by default. Device storage is opt-in.

Web K is distributed under the [GNU GPL v3](LICENSE). Upstream notices are retained. The fixtures, rebuild script and modified source accompany this package.

The Windows suite reported 8,633 passed, 0 failed and 63 skipped. The 12 previously failing assertions passed. All 79 tests in their seven files passed separately using the normal test timeouts. These totals combine the full parallel run (8,584 passed) with a serial rerun of 3 files whose setup hit a 60-second timeout (49 passed, 0 failed, 0 skipped on retry). [Per-assertion results](checks/windows-suite.json)
