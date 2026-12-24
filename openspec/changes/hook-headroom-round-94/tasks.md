## 1. Build
- [x] 1.1 Red tests: creations through the on-demand script on both versions; stop on DevTools close; second evaluation keeps the recording
- [x] 1.2 H1, with bytes of both files
- [x] 1.3 H2, one commit per step
- [x] 1.4 Results table in the design; Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
## 2. QA
- [ ] 2.1 `HOOK_MEASURE` against cd223d70, alone on the machine: no slowdown
- [ ] 2.2 Memory: Record creations on both fixtures, also after a reload
