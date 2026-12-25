## 1. Build
- [x] 1.1 Move `startup.ts` and `profile-compare.ts`; the panel's tests stay green unchanged
- [x] 1.2 Red test for the claim; then the fix
- [x] 1.3 Requests per activity
- [x] 1.4 Record from page start and startup steps
- [x] 1.5 Kept recording in the devtools page with its limits
- [x] 1.6 e2e on both fixtures, written, not run
- [x] 1.7 agent-tools.adoc and CHANGELOG (Unreleased); main specs in sync. Not `timeline.adoc`
- [x] 1.8 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-agents.js, hook-plugins.js and prehook.js
## 2. QA
- [x] 2.1 Measure startup in the panel and the agent's steps for the same component: the same steps
- [x] 2.2 Agent recording with reload while the panel is closed, open and hidden
- [x] 2.3 SLOW=4
- [x] 2.4 The real client: a reload right after a tool has answered (last step of `agent-real-client.spec.ts`)
- [x] 2.5 Characters of `getAgentRecording()` after the start of both fixtures (8,802 on Aurelia 2, 5,773 on Aurelia 1)
