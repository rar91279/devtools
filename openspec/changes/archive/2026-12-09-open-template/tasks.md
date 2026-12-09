# Tasks

TDD: write the failing test or the check first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times. Not a recording path: no measurement.

## 1. Sources check

- [x] 1.1 In real DevTools on both fixtures, list the source-map sources the locator sees; record here whether `user-card.html` (v2) and the v1 `user-card` view are among them (D1). If v1 has none, cut the v1 half and note it here.
  - v2 dev server: `user-card.html`. v2 builds (both): `src/components/user-card.$au.ts`, the plugin's build name for the `.html` module. v1 webpack: no view file at all, so the v1 half is cut (entries hidden, guide says why).

## 2. Lookup, Aurelia 1 first

- [x] 2.1 Failing unit tests "Aurelia 2 sibling", "Vite build name", "Ambiguous name" for `templateFor` (D3); "Aurelia 1 viewUrl" dropped with the v1 half.
- [x] 2.2 `templateFor` (D3). `getTemplateInfo(id)` dropped: the panel has the name and the class lookup gives the path (see Build notes).

## 3. Target and UI

- [x] 3.1 Failing unit tests: `locateForEditor` resolves a `template` target to the file at line 1; "Hidden without a template" rendered.
- [x] 3.2 `EditorTarget` `template`, `locateForEditor`, the More menu and Definition entries (D4).

## 4. E2E

- [x] 4.1 v1 cut in 1.1: "Aurelia 1: no view file in the source maps, so no template entries", three times (3 of 3).
- [x] 4.2 The same on the v2 fixture.

## 5. Docs and close

- [x] 5.1 Guide Components and Settings (editor), Antora `components.adoc`; the More menu docs screenshot.
- [x] 5.2 `openspec validate open-template --strict`.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.4 `bun run build` so `dist/` is current.
