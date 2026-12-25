## 1. Build
- [x] 1.1 Build mode `hook-agents` with its bar, `build` and `start` scripts, stamp over all levels
- [x] 1.2 Tests first: signal, one load, timeout, forged payload, second build
- [x] 1.3 Loader in the hook and in the devtools page
- [x] 1.4 Move `issues`, `profile` and `report`; the ranking comes from `rankComponents`
- [x] 1.5 Masking test over every tool: a page with `token` in each kind of source gives no plain value
- [x] 1.6 docs/team/architecture.md: the new script and the signal
- [x] 1.7 agent-tools.adoc and CHANGELOG (Unreleased); main specs in sync. Not `timeline.adoc`
- [x] 1.8 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-agents.js, hook-plugins.js and prehook.js
## 2. QA
- [x] 2.1 Both fixtures without opening the panel
- [x] 2.2 `HOOK_MEASURE` against the round 95 build: install time and heap (install 23.8 to 24.6 ms on Aurelia 2, 24.3 to 24.9 ms on Aurelia 1, heap 0.02 MB more)
- [x] 2.3 After a reload the script loads again with the next call
