## 1. Build
- [x] 1.1 The two unit tests with fake timers: both fail at HEAD, neither fits the failed run, so they were not kept. A third one, a pick in Elements without a tree read, fails with the words of the failed run
- [x] 1.2 The fix for the proven cause only
- [x] 1.3 CHANGELOG (Unreleased) if behaviour changed; main specs in sync
- [x] 1.4 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
## 2. QA
- [x] 2.1 `keep-selection-devtools` 60 times on Aurelia 1 with SLOW=4, 30 times on Aurelia 2
