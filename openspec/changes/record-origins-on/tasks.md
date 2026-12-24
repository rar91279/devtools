## 1. Build
- [ ] 1.1 Red tests: default on with nothing stored, stored `false` stays off, both in the shell and in the devtools page; no `Error` while the Store log is paused, both versions
- [ ] 1.2 Hook line in `store.ts`; measure the bytes
- [ ] 1.3 Default in both places
- [ ] 1.4 Texts of `originView`, both templates
- [ ] 1.5 e2e `store-devtools`, `messaging-devtools` and `aurelia1-devtools`: turn the setting off first where they test the button, written, not run
- [ ] 1.6 Antora pages and CHANGELOG (Unreleased); main specs in sync (settings, store, messaging), `record-origins-cost.md`
- [ ] 1.7 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
## 2. QA
- [ ] 2.1 Fresh profile, both fixtures: the first action after opening the Store has its frame
- [ ] 2.2 Origins benchmark once with the Store log paused: no difference to off
