# Tasks

TDD: the failing unit test first for each behaviour fix; each deletion records a grep proof here before the code goes. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. No permission added; pre-hook at most 3840 bytes; `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Detection from the inspected tab (audits 3, 16)

- [x] 1.1 Failing unit tests: a message from another tab id runs no eval; a version `'2;alert(1)'` evals `null`.
- [x] 1.2 D1 and D2 in `src/devtools/devtools.ts`; 1.1 passes.

## 2. Legacy relay (audit 4)

- [ ] 2.1 Grep proof: `emitDevtoolsEvent`, `createPropertyWatchers`, `tryEventDrivenWatching`, `useEventDrivenWatching`, `property-change`, `tree-change`, `aurelia-devtools:` over `src`, `tests`, `e2e`; paste the hits here and name the user of `serializePropertyValue`.
- [ ] 2.2 Delete the content-script forwarders, the shell listener, the sidebar event-driven watching and detach eval, `createPropertyWatchers` and `emitDevtoolsEvent` and their wiring; move `serializePropertyValue`; delete the tests that cover only deleted code. Re-grep: no hits outside the moved helper.
- [ ] 2.3 Targeted: the property-watch unit specs and the property-watch e2e specs on both fixtures (Aurelia 1 first).

## 3. web_accessible_resources (audit 7)

- [ ] 3.1 Failing unit test: `manifest.json` has no `web_accessible_resources`.
- [ ] 3.2 Grep proof for `web_accessible_resources` in the repo (manifest, specs, docs, build config); remove the block, update `docs/team/architecture.md` and any release-packaging check.
- [ ] 3.3 E2E in real DevTools on both fixtures: the Aurelia panel, Elements sidebar and Sources pane render.

## 4. Docs link (audit 10)

- [ ] 4.1 List the docs URLs in Aurelia 1 and 2 error messages in `design.md` Results.
- [ ] 4.2 Failing unit tests: Aurelia docs URL kept; other URL dropped.
- [ ] 4.3 Narrow `DOCS_URL` (D5); 4.2 passes.

## 5. Close

- [ ] 5.1 `openspec validate audit-trust-boundaries --strict` and `openspec validate --all --strict`.
- [ ] 5.2 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.3 `bun run build`; `dist/manifest.json` has no `web_accessible_resources`.
