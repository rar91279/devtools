## 1. Build
- [x] 1.1 Tests first for all three
- [x] 1.2 Router text
- [x] 1.3 Startup selection
- [x] 1.4 Overview bar; `overview-devtools.spec.ts` line 69 reads "2 apps"
- [x] 1.5 overview.adoc, router.adoc and CHANGELOG (Unreleased); main specs in sync
- [x] 1.6 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-agents.js, hook-plugins.js and prehook.js
## 2. QA
- [x] 2.1 Overview bar with one app, two apps and an iframe
- [x] 2.2 Tree conditions and the Columns button (fc021d5c, 2fb01df2) in the real panel; tree read of 1,000 and 5,000 components against the commit before the conditions (medians 6.4 to 6.0 ms with 1,000 components, 28.0 to 27.7 ms with 5,000)
