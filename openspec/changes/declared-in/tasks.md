# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v2 fixture (`dist` and `dist-prod`) before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Verify

- [x] 1.1 D5 fixture (`?slots`, `frame-box`), then D1 on the starting commit: the scope walk reaches `app` for the projected `user-card`, a nested projection and `au-compose` with a `template` string; record the result in `design.md`.

## 2. Hook

- [x] 2.1 Failing unit tests: "Projected element", "Inside a repeat in the projection", "Ordinary child, composed and routed", "Aurelia 1".
- [x] 2.2 D3: move `FRAMEWORK_ELEMENTS` to `src/shared`; Components tab tests stay green.
- [x] 2.3 D2 in `extractControllerInfo`; `declaredIn` in the shared type.

## 3. Inspector

- [x] 3.1 Failing rendered tests: the header line and link with `declaredIn`, none without; the link calls the owner-selection path on both surfaces.
- [x] 3.2 D4 in `inspector-view.html|ts`.

## 4. E2E and docs

- [x] 4.1 E2E "Slots page in Chrome" and "Elements pane"; Aurelia 1 fixture once: no line on any component.
- [x] 4.2 User guide and Antora: the Declared in line, and why composed, routed and Aurelia 1 content show none; docs screenshot of the header with the line.

## 5. Close

- [x] 5.1 `openspec validate declared-in --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.3 `bun run build` so `dist/` is current.
