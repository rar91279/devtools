## 1. Build
- [x] 1.1 Tests first per area and version
- [x] 1.2 `definition` with file and line
- [x] 1.3 `forms` and `i18n` with the script on demand
- [x] 1.4 `scope` and `template`; stop at 29,500 bytes and report what is left out
- [x] 1.5 e2e on both fixtures, written, not run
- [x] 1.6 agent-tools.adoc and CHANGELOG (Unreleased); main specs in sync. Not `timeline.adoc`
- [x] 1.7 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-agents.js, hook-plugins.js and prehook.js
## 2. QA
- [ ] 2.1 `definition` on a Vite dev server, a production build with maps and one without (right on Aurelia 2 on all three; on Aurelia 1 `file` and `line` are missing, see the backlog)
- [x] 2.2 Inspector, i18n and Validation tab beside the agent's answers (the same forms and keys, with the panel never opened too)
