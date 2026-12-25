## 1. Build
- [x] 1.1 Move texts, `growthLines` and `COUNT_ROWS`; the panel's tests stay green
- [x] 1.2 Tests first for the steps, the owner and the signals
- [x] 1.3 Tool and devtools page
- [x] 1.4 e2e on both fixtures, written, not run
- [x] 1.5 agent-tools.adoc and CHANGELOG (Unreleased); main specs in sync. Not `timeline.adoc`
- [x] 1.6 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-agents.js, hook-plugins.js and prehook.js
## 2. QA
- [x] 2.1 The check once by hand in the Memory tab and once by an agent: the same result (the same result, also the same wrong one for an `if` with `cache: false`, see the backlog)
- [ ] 2.2 With the real client: no false leak (no false leak, but a real one is missed: an `if` with `cache: false` on Aurelia 2)
