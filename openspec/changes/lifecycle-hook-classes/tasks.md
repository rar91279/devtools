# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Not a recording path: no measurement.

## 1. Hook

- [ ] 1.1 Failing unit tests "Snapshot classes", "No lifecycleHooks", "Class-only hook" (snapshot half), "Class source".
- [ ] 1.2 `extractLifecycleHooks` classes (D1), `lifecycleHookSource` class index and `getLifecycleHookSource` (D2), `LifecycleHookInfo.classes` in `types.ts`.

## 2. Inspector

- [ ] 2.1 Failing rendered unit tests "Sub-row" and "Class-only hook" (header count), plus the editor target carrying `classIndex`.
- [ ] 2.2 `hookRows`, `inspector-view.html` sub-rows and open actions (D3), `EditorTarget` `classIndex`, `locateForEditor` pass-through.

## 3. E2E

- [ ] 3.1 "Fixture hook class" and "Open in Sources" on the v2 fixture.
- [ ] 3.2 The existing Aurelia 1 Lifecycle hooks spec, once (unchanged section).

## 4. Docs and close

- [ ] 4.1 Guide Components "Lifecycle hooks" and "Aurelia 1 differences", Antora `components.adoc`; the Lifecycle hooks docs screenshot.
- [ ] 4.2 `openspec validate lifecycle-hook-classes --strict`.
- [ ] 4.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.4 `bun run build` so `dist/` is current.
