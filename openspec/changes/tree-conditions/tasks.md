## 1. Build
- [x] 1.1 The flat view of 1,000 `if` in `hook-tree-bench`; numbers in design.md, "As built"
- [x] 1.2 Red tests: `if` in a component, in a `repeat` view and in another `if`, `if.bind` on a repeated element, `switch`, an `if` without a binding, cached rows
- [x] 1.3 Hook field; measure the bytes, stop above 400
- [x] 1.4 Row, title, accessible name, 240 px
- [x] 1.5 e2e on the Aurelia 2 fixture (`toggled-panel`), written, not run
- [x] 1.6 Antora pages and CHANGELOG (Unreleased); main specs in sync (components)
- [x] 1.7 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
## 2. QA
- [x] 2.1 `HOOK_MEASURE` and `TREE_MEASURE`, 3 runs each, against the commit before this change; apply the stop rule. Measured 2026-12-25 (round 95 QA) in Chrome, 12 page loads each, one `if` per component: 1,000 components 5.4 to 6.2 ms, 5,000 components 28.5 to 33.0 ms, both about 15 % slower. Above the 10 % of the stop rule; plain loops in `conditionOf` still leave 10 to 15 %. Solved afterwards: the hook remembers each condition in a WeakMap, so only the first read looks it up. Measured again the same way: 1,000 components 6.3 to 6.8 ms (8 %, 10 loads), 5,000 components 32.7 to 31.8 ms (6 loads)
- [x] 2.2 Tree at 240 px and wide, light and dark, `$au0` and badges beside a long condition
