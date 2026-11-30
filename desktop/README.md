# Windows Desktop verification

These three screenshots show the product’s Qt dialogs in a separate instrumented executable on Windows x64. The fixture supplies sample messages, navigation targets and bot responses. The production review executable was built with MSVC 14.44 and Qt 6.12.

The [Black / Blue theme](Blockwave-Black-Blue.tdesktop-theme) was loaded through Telegram Desktop’s theme engine before these screenshots were taken. To preview it, choose the theme file from Chat Settings. The [MSVC toolchain file](msvc-toolchain.cmake) excludes MinGW header prefixes when CMake searches for MSVC dependencies.

| Personal topics | Message follow-up | Business bot access |
| --- | --- | --- |
| [![One selected file](03-topics-return.png)](03-topics-return.png) | [![Recover from an invalid date](04-followup-invalid-date.png)](04-followup-invalid-date.png) | [![Bot removal stopped](08-bot-stale.png)](08-bot-stale.png) |

The [Desktop patch](Telegram-Desktop.patch) was checked against [Telegram Desktop commit f799b4f](https://github.com/telegramdesktop/tdesktop/tree/f799b4f5261d82b36e64f1984f9527d305ec0f79). Apply it at the root of a clean checkout with `git apply --index Telegram-Desktop.patch`, using the path to the downloaded patch. The [scenario log](native_result.txt) records the restored search selection, date correction message and zero stale bot removal writes. Authenticated account and live bot integration still require verification.
