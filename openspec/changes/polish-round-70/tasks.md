# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in Results.

## 2. Small UX items (group B)

- [x] 2.1 Unit first ("Store count and names"), then D1 and D2 (Overview); e2e "One inset" (written, not run).
- [x] 2.2 D3 Computed kind place; e2e "Getter and setter rows align" (written, not run).
- [x] 2.3 Unit first ("Narrow panel", "Key kind only", "More facts"), then D4 (Services header).
- [x] 2.4 Unit first ("Rendered element", "Converter"), then D5 (Resources header).
- [x] 2.5 Unit first ("Sentence case"), then D6 (Router labels); update e2e selectors that read the old labels (written, not run).

## 3. Ponytail leftovers (group C)

- [x] 3.1 D7 `PLUGIN_TABS` as name to tab id; the Overview link tests stay green.
- [x] 3.2 Unit first ("Stacked start size"), then D8 (`split-pane` `stackedStart`, Profiler passes 3 rows, CSS cap removed); e2e "Narrow list grows" (written, not run). Under the D8 stop rule revert and record instead.

## 4. Docs

- [x] 4.1 `docs/user-guide.md` and the Antora pages: Overview Store fact, Services header, Resources header, Router labels, Profiler narrow list.

## 5. Check

- [x] 5.1 `bun run lint`, `bun x openspec validate polish-round-70 --strict`, `bun run build`.
- [x] 5.2 QA: e2e on both fixtures and the screenshots (Overview, computed, Services, Resources, Router, Profiler narrow).
