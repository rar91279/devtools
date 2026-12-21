# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they never run Playwright or the docs screenshot run (QA does, once). No product code, 0 hook bytes. No git worktrees. Leave `docs/antora/modules/ROOT/_AureliaDevTools.pdf` alone. Build after `docs-overhaul`. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; the label list in the commit body.

## 2. Build

- [x] 2.1 Checks first in `tests/docs-structure.spec.ts`: "First in the nav", "Link and version"; they fail.
- [x] 2.2 `quick-start.adoc` and the nav entry; the guide section (D1, D2).
- [x] 2.3 README (D3).

## 3. QA

- [x] 3.1 QA: unit, lint, build; follow the six steps once in headless Chrome on the Aurelia 2 fixture with the docs screenshot run; add a screenshot for a step without one if the run can take it; read the page in light and dark.
