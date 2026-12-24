# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No new dependency, permission or manifest change; `hook.js` stays at or under 249,800 (never raised); `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Tool

- [x] 2.1 Unit first ("Element input schema", "Owner of a child element", "Not an element", "No owner", the discovery scenario still green), then D1 and D2 in `agent-tools.ts` and `install.ts`.
- [x] 2.2 Record `build/hook.js` bytes (Verify first 4) in the commit body.
- [x] 2.3 e2e "agent tools find the component of an element on Aurelia 1 and 2" in `e2e/tests/agent-tools-devtools.spec.ts` (written, not run): `runTool` with `{ element: <a button inside a counter component> }` passed inside `app.evaluate`.

## 3. Docs

- [x] 3.1 `docs/user-guide.md` "Agent tools": seven tools, the new bullet; Antora `agent-tools` the same.

## 4. QA

- [x] 4.1 QA: unit, lint, build; `agent-tools-devtools` on both fixtures; hook bytes recorded; no screenshot change.
- [x] 4.2 The user's manual check: with chrome-devtools-mcp and `--categoryExperimentalThirdParty=true`, ask an agent which component owns a snapshot element; the answer's id opens in `aurelia_component_state`. **Closed 2026-12-24.** Not checked by hand. Browser tests call the tools directly, never through chrome-devtools-mcp; moved to the manual checks in docs/team/roadmap.md.
