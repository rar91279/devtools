# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure first

- [ ] 1.1 Design D7 baseline: `HOOK_MEASURE` Timeline with 500 clicks on both fixtures at HEAD, 3 runs each, in Results.

## 2. Hook

- [ ] 2.1 Failing unit tests for `src/hook/exclude-rules.ts`: malformed entries dropped, cap 50, event, component and message matches, empty rules match nothing.
- [ ] 2.2 Design D2; 2.1 passes.
- [ ] 2.3 Failing unit tests: Timeline "Excluded event", "Excluded component", "Excluded row is no cause" (v2 and v1 push paths); message log "Excluded channel".
- [ ] 2.4 Design D3 and D4; 2.3 passes.

## 3. Devtools page and preference

- [ ] 3.1 Failing unit tests: `readExcludeRules` drops malformed entries; the devtools page evaluates `setExcludeRules` after an install and on a `storage` event for `au-devtools.excludeRules`.
- [ ] 3.2 Design D1 and D5; 3.1 passes.

## 4. UI

- [ ] 4.1 Failing unit tests: Timeline "Exclude an event", the component button only when the row names one, "Remove a rule"; Messaging "Exclude this message" and its chip.
- [ ] 4.2 Design D6 (plain CSS with tokens, Components-header button style, no raw px spacing); 4.1 passes.
- [ ] 4.3 e2e `exclude-rules-devtools` on both fixtures: "New rows excluded", "Rules after a reload", "Exclude from the detail".

## 5. Docs and check

- [ ] 5.1 Guide Timeline and Messaging sections (the published badge counts recorded messages only), Antora pages, screenshot only if the docs show the detail pane.
- [ ] 5.2 Design D7 after: same runs with no rules and with 10 rules, in Results; `build/hook.js` bytes.
- [ ] 5.3 `bun run lint`, `bun x openspec validate exclude-rules --strict`, `bun run build`.
