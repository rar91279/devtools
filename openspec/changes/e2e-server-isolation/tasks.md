# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`. Never stop, restart or reuse the user's servers on 4173, 4180, 4181 and 5173; never edit, revert or commit `e2e/fixtures/aurelia-app/package.json` (the user's uncommitted `dev` change). After changing the fixture, rebuild it (`dist`, `dist-prod`) before e2e; normalise any fixture `bun.lock` so it has no `private-registry.example` URL. `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Commit each finished task.

## 1. Guard (test first)

- [x] 1.1 Confirm in the installed Playwright (1.62.1, `node_modules/playwright/lib`) that `webServer` setup runs before `globalSetup`; if not, run the same check from a worker-scoped auto fixture in `e2e/helpers/extension-fixture.ts` and note it in design Results.
- [x] 1.2 Failing unit test `tests/e2e-global-setup.spec.ts` for the pure check in `e2e/global-setup.ts` (scenario "Marker answer"): marker with the expected `outDir` passes; HTML, a wrong `outDir` and a refused connection fail with the port and what answered.
- [x] 1.3 Write `e2e/global-setup.ts` (fetch per port, the check from 1.2, no process handling) and the preview-only `/__e2e-fixture` plugin in `e2e/fixtures/aurelia-app/vite.config.ts`; 1.2 passes.

## 2. Port 4192

- [x] 2.1 `e2e/playwright.config.ts`: v2 command `bun run build && bun x vite preview --port 4192 --strictPort`, `url` and `baseURL` `http://localhost:4192`, `globalSetup`; the docs config inherits the guard and checks 4176 (`dist-docs`).
- [x] 2.2 Replace `localhost:4173` with `localhost:4192` in `e2e/tests` and `e2e/helpers` (about 146 literals); re-grep `4173` under `e2e/` afterwards: only `fixtures/aurelia-app/package.json` (the user's, untouched) and `fixtures/saved-profile.json` (data) may remain.
- [x] 2.3 Targeted e2e, 1 run each, with the user's dev server still on 4173: the eight round 45 failures (`errors`, `inspector-devtools`, `open-in-editor-devtools`, `open-template-devtools`, `profiler-devtools`, `workspace-devtools`) and `force-branches-devtools`; confirm 4173 still answers afterwards.
- [x] 2.4 Scenario "Dev server on the preview port": start `bun x vite --port 4192 --strictPort` in the fixture, run one short spec, expect the guard's message, stop only that server you started.

## 3. Docs

- [x] 3.1 `docs/team/architecture.md` Playwright paragraph: v2 preview on 4192, the guard, the never-stop rule; CLAUDE.md "Testing Setup" one line if it names a port (it does not today: skip then).
- [x] 3.2 Fill design Results; `openspec validate e2e-server-isolation --strict`.
