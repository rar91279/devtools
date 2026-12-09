# Tasks

TDD: write the failing test or the check first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times. Not a recording path: no measurement.

## 1. Sources check

- [ ] 1.1 In real DevTools on both fixtures, list the source-map sources the locator sees; record here whether `user-card.html` (v2) and the v1 `user-card` view are among them (D1). If v1 has none, cut the v1 half and note it here.

## 2. Lookup, Aurelia 1 first

- [ ] 2.1 Failing unit tests "Aurelia 1 viewUrl", "Aurelia 2 sibling", "Ambiguous name" for `templateFor` (D3).
- [ ] 2.2 `templateFor`; `getTemplateInfo(id)` with its v1 module and v2 path (D2) and its unit tests (v1 first).

## 3. Target and UI

- [ ] 3.1 Failing unit tests: `locateForEditor` resolves a `template` target to the file at line 1; "Hidden without a template" rendered.
- [ ] 3.2 `EditorTarget` `template`, `locateForEditor`, the More menu and Definition entries (D4).

## 4. E2E

- [ ] 4.1 "Open template in Sources" and "Open template in editor" on the v1 fixture (unless cut in 1.1), three times.
- [ ] 4.2 The same on the v2 fixture.

## 5. Docs and close

- [ ] 5.1 Guide Components and Settings (editor), Antora `components.adoc`; the More menu docs screenshot.
- [ ] 5.2 `openspec validate open-template --strict`.
- [ ] 5.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.4 `bun run build` so `dist/` is current.
