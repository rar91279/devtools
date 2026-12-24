## 1. Build
- [x] 1.1 Search for readers: none left. `inspector-view` reads `bindings` and `controllers`; `agent-tools.ts`, the plugin API and the docs do not use the snapshot; the e2e specs read `bindings` or replace the call
- [x] 1.2 Tests to the new shape: `hook-template-tags`, `hook-template-repeat`, `inspector-view`, `sidebar-debug-host`
- [x] 1.3 Remove the fields and types; measure the bytes
- [x] 1.4 Main specs in sync
- [x] 1.5 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
## 2. QA
- [ ] 2.1 Template section of `counter`, a repeat with 12 items and an `if` on both fixtures
