## Why

Round 45 QA (2026-12-15): port 4173 was held by the user's own `vite --port 4173` dev server (WebStorm runs `bun run dev`, using the user's uncommitted `dev` script in `e2e/fixtures/aurelia-app/package.json`). `e2e/playwright.config.ts` serves the v2 preview build on 4173 with `reuseExistingServer: !process.env.CI`, and Playwright's reuse check only asks whether the URL answers. So it silently reused the dev server and 8 Aurelia 2 tests that expect the bundled preview build failed (`errors`, `inspector-devtools` 2, `open-in-editor-devtools`, `open-template-devtools`, `profiler-devtools` 2, `workspace-devtools`). QA had to rerun six files on a temporary port. The suite must not collide with, or silently reuse, a developer's own server, and it must never stop one (the user keeps servers on 4173, 4180, 4181 and 5173).

Roadmap feature id: `e2e-server-isolation` (roadmap "Next: round 46", item 1). Dependencies: none.

## What Changes

- The v2 preview build moves from port 4173 to a dedicated port, 4190, started from the Playwright config itself (`bun run build && bun x vite preview --port 4190 --strictPort`), so the fixture's `package.json` (and the user's uncommitted `dev` change in it) is not touched.
- The fixture's Vite config answers `/__e2e-fixture` from the preview server only (`configurePreviewServer`), with the served `outDir`; a dev server never answers it with that body.
- A Playwright `globalSetup` checks every reused v2 server (4190 preview, 4174 production, 4176 docs) through that marker before any test runs, and fails with the port and what answered when it is not the expected fixture build. It never stops a process.
- Every e2e URL `localhost:4173` moves to `localhost:4190`; `docs/team/architecture.md` names the new port.

Not built: a port registry or env-var port overrides (nobody asked); a freshness check of a reused preview build (Playwright starts and stops its own servers, so only a hand-started preview can be stale; noted in the guard's message); changes to unit tests that use `localhost:4173` as plain data.

Aurelia 1: the v1 fixture keeps 4175 (`server.ts`, a Bun server no developer runs as a dev server); the guard checks it serves `/dist/app.js`.

## Capabilities

### New Capabilities
- `e2e-test-servers`: which ports the Playwright fixture servers use and when a running server may be reused.

### Modified Capabilities
None.

## Impact

- `e2e/playwright.config.ts` (v2 command, URL, `globalSetup`), new `e2e/global-setup.ts`, `e2e/docs/playwright.config.ts` (inherits the guard), `e2e/fixtures/aurelia-app/vite.config.ts` (marker middleware, preview only).
- About 146 `localhost:4173` literals in `e2e/tests` and `e2e/helpers` become `localhost:4190`; `e2e/fixtures/saved-profile.json` keeps its recorded 4173 URL (data, not a server).
- `docs/team/architecture.md` Playwright paragraph. No product code, no dependency, `package.json` and `manifest.json` unchanged; `e2e/fixtures/aurelia-app/package.json` is never edited or committed.
