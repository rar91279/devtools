# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes (at most +40 only if Verify first 3 needs it, measured and named in the commit). No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Specs

- [x] 2.1 Add MODIFIED deltas for the requirements that quote the old words: `services-tab` registration list header (the "Service", "Lifetime", "Created" requirement) and "Used by"; `table-columns` (Lifetime scenario); `timeline-tab-ui` row type column, "Event detail", "Event section words" and every scenario naming "Event section"; the Inspector kind label requirement in `component-inspector`; the Profiler row name requirement for Aurelia 1. Leave `service-registry-inspection` "Lifetime is read ..." (hook data name, not a shown word). `openspec validate ux-framework-words --strict`.

## 3. Build (unit first, then code)

- [x] 3.1 Inspector `kindLabel` "template controller".
- [x] 3.2 Services "Registration" and "in inject" (D3).
- [x] 3.3 Timeline "DOM event(s)", "Details", "Name" (D2).
- [x] 3.4 Aurelia 1 "attach" / "detach" (D4).
- [x] 3.5 Binding labels in `format.ts` (D5).
- [x] 3.6 e2e (written, not run) and docs: every hit from Verify first 2, `docs/user-guide.md` and the Antora pages.

## 4. QA

- [x] 4.1 QA: unit, lint, build; full Playwright suite on both fixtures; a saved Timeline and a saved profile from before the change still load; screenshots with the renamed words regenerated in the one docs run.
