# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Inspector

- [x] 1.1 Failing rendered tests: "Name link calls Show in Services" and "Pane has no button".
- [x] 1.2 D1 in `inspector-view.html|ts` and the DI styles; remove `dep-show`.

## 2. E2E and docs

- [x] 2.1 The Show in Services e2e (`services.spec.ts` and the Aurelia 1 one) clicks the name; v2 once, Aurelia 1 three times.
- [x] 2.2 User guide (DI row and the Show in Services list), Antora, glossary in `design-constraints.md` if it names the per-dependency button; regenerate the docs screenshots that show the DI section.

## 3. Close

- [x] 3.1 `openspec validate dependency-name-links --strict`.
- [x] 3.2 Senior Engineer code-quality review; fix should-fix findings.
- [x] 3.3 `bun run build` so `dist/` is current.
