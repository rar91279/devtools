## Context

`e2e/playwright.config.ts` starts three `webServer`s, each with `reuseExistingServer: !process.env.CI`: v2 preview on 4173 (`bun run build && bun run preview`, the fixture script `vite preview`, Vite's default preview port), v2 production on 4174 (`--strictPort`), v1 on 4175 (`bun server.ts`). `e2e/docs/playwright.config.ts` adds the docs build on 4176 (`reuseExistingServer: true`) and reuses `base.webServer.slice(2)`; `e2e/compat/playwright.config.ts` uses 4177 with reuse off. `open-template-devtools` spawns its own dev server on 4178.

Playwright decides "already running" from the URL's status alone. Vite's dev and preview servers both fall back to `index.html` with 200 for unknown paths when the request accepts `*/*` or sends no `Accept` (`htmlFallbackMiddleware`, Vite 7), so no URL alone tells a dev server from the preview build.

Ports in use on the user's machine (2026-12-15): 4173 (the user's dev server), 4180, 4181, 5173. Never stop them.

## Decisions

### D1 A dedicated v2 preview port: 4192

`command: 'bun run build && bun x vite preview --port 4192 --strictPort'`, `url: 'http://localhost:4192'`, `use.baseURL` the same. 4192 is outside Vite's defaults (5173 dev, 4173 preview) and the user's ports, and away from the suite's own 4174 to 4178. `--strictPort` makes a second preview fail instead of drifting to 4193. The command lives in the Playwright config, as the docs config already does, so the fixture `package.json` stays as the user has it. Changed from the planned 4190 during the build (round 46): 4190 (ManageSieve) is on the WHATWG fetch and Chromium blocked-ports list, so Chrome refuses it (`ERR_UNSAFE_PORT`) and Node fetch answers `bad port`; 4191 was held by a leftover server.

Why not keep 4173 with reuse off: Playwright would then fail on every run while the user's dev server runs, and the rule forbids stopping it.

### D2 Reuse only a verified build

The fixture's `vite.config.ts` gets a small plugin, like `devtoolsJson`, with only `configurePreviewServer`: `GET /__e2e-fixture` answers `{"fixture":"aurelia-app","outDir":"<outDir>"}` as JSON. `e2e/global-setup.ts` (Playwright runs plugin setup, that is the `webServer`s, before `globalSetup`) fetches it on 4192 (`dist`), 4174 (`dist-prod`) and, when the docs config runs, 4176 (`dist-docs`), and fetches `http://localhost:4175/` expecting `/dist/app.js` in the HTML. A mismatch throws `Port <n> is served by something other than the e2e fixture (<what it saw>). Stop that server or free the port; the suite never stops it.` The check runs whether the server was reused or started, so it costs one request per port (under 50 ms).

Why not `reuseExistingServer: false`: every targeted e2e run would rebuild both v2 builds, and a stray server would still fail the run, only with a less clear message.

### D3 URLs in the specs

Replace the literal `localhost:4173` with `localhost:4192` in `e2e/tests` and `e2e/helpers` (one mechanical edit; the specs already use literals for 4174 and 4175). The docs config sets its own `baseURL`. Unit tests and `saved-profile.json` keep 4173: it is data there.

## Risks / Trade-offs

- A hand-started preview on 4192 with an old build passes the guard; the message and the design say so. Playwright's own servers are rebuilt at every start.
- Docs and screenshots that show `localhost:4173` (user guide, Antora) are examples, not the suite's port; they stay.

## Results

Developer (2026-12-15):
- 1.1: in Playwright 1.62.1 `createGlobalSetupTasks` (`lib/runner/index.js`) runs the plugin setup tasks (the `webServer`s) before the `globalSetup` files, so the guard lives in `e2e/global-setup.ts`; no fixture fallback. The docs config has its own `e2e/docs/global-setup.ts` (4176 `dist-docs`, 4175), because it starts only the docs build and the v1 server.
- Port: 4192, not 4190. Node fetch answered `bad port` for 4190: it is on the WHATWG fetch blocked-ports list (ManageSieve), which Chromium also refuses (`ERR_UNSAFE_PORT`). 4191 was held by a leftover `server.ts` from an earlier session (as was 4190, by a stale `vite preview`); neither was stopped. A refused connection names the cause (`fetch failed: ECONNREFUSED`).
- 143 `localhost:4173` literals in 61 spec files, the frames comment and the router-tab URL regex moved; `grep 4173 e2e` leaves only the user's `package.json` and `saved-profile.json`. The reactivity-inspection spec scenario names `:4192`.
- Unit: `tests/e2e-global-setup.spec.ts` 6 pass.
- 2.3: with the user's dev server on 4173 running, `errors`, `inspector-devtools`, `open-in-editor-devtools`, `open-template-devtools`, `profiler-devtools`, `workspace-devtools`, `force-branches-devtools`, `router-tab` and `iframe-apps-devtools`: 108 passed (3.8 min); 4173 still answered 200 afterwards.
- 2.4: with `vite --port 4192 --strictPort` (dev) running, `hook-size.spec.ts` failed before any test with "Port 4192 is served by something other than the e2e fixture (it answered an index.html page) ..."; the dev server still listened; then I stopped only that server.
