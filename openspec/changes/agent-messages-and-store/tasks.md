## 1. Build
- [x] 1.1 Tests first for both areas, both versions, masking and cuts
- [x] 1.2 Areas, and messages in the agent's one recording
- [x] 1.3 Size of the `store` answer on both fixtures before and after, in design.md
- [x] 1.4 e2e on both fixtures, written, not run
- [x] 1.5 agent-tools.adoc and CHANGELOG (Unreleased); main specs in sync. Not `timeline.adoc`
- [x] 1.6 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-agents.js, hook-plugins.js and prehook.js
## 2. QA
- [x] 2.1 Messaging tab open and paused while an agent records: the Pause button tells the truth
- [x] 2.2 Store answer after 500 actions: size and time (2,924 characters on Aurelia 2, 6,299 on Aurelia 1, under 1 ms)
