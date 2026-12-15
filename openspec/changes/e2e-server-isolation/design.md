## Context

`e2e/playwright.config.ts` starts three `webServer`s, each with `reuseExistingServer: !process.env.CI`: v2 preview on 4173 (`bun run build && bun run preview`, the fixture script `vite preview`, Vite's default preview port), v2 production on 4174 (`--strictPort`), v1 on 4175 (`bun server.ts`). `e2e/docs/playwright.config.ts` adds the docs build on 4176 (`reuseExistingServer: true`) and reuses `base.webServer.slice(2)`; `e2e/compat/playwright.config.ts` uses 4177 with reuse off. `open-template-devtools` spawns its own dev server on 4178.

Playwright decides "already running" from the URL's status alone. Vite's dev and preview servers both fall back to `index.html` with 200 for unknown paths when the request accepts `*/*` or sends no `Accept` (`htmlFallbackMiddleware`, Vite 7), so no URL alone tells a dev server from the preview build.

Ports in use on the user's machine (2026-12-15): 4173 (the user's dev server), 4180, 4181, 5173. Never stop them.

## Decisions

### D1 A dedicated v2 preview port: 4190

`command: 'bun run build && bun x vite preview --port 4190 --strictPort'`, `url: 'http://localhost:4190'`, `use.baseURL` the same. 4190 is outside Vite's defaults (5173 dev, 4173 preview) and the user's ports, and away from the suite's own 4174 to 4178. `--strictPort` makes a second preview fail instead of drifting to 4191. The command lives in the Playwright config, as the docs config already does, so the fixture `package.json` stays as the user has it.

Why not keep 4173 with reuse off: Playwright would then fail on every run while the user's dev server runs, and the rule forbids stopping it.

### D2 Reuse only a verified build

The fixture's `vite.config.ts` gets a small plugin, like `devtoolsJson`, with only `configurePreviewServer`: `GET /__e2e-fixture` answers `{"fixture":"aurelia-app","outDir":"<outDir>"}` as JSON. `e2e/global-setup.ts` (Playwright runs plugin setup, that is the `webServer`s, before `globalSetup`) fetches it on 4190 (`dist`), 4174 (`dist-prod`) and, when the docs config runs, 4176 (`dist-docs`), and fetches `http://localhost:4175/` expecting `/dist/app.js` in the HTML. A mismatch throws `Port <n> is served by something other than the e2e fixture (<what it saw>). Stop that server or free the port; the suite never stops it.` The check runs whether the server was reused or started, so it costs one request per port (under 50 ms).

Why not `reuseExistingServer: false`: every targeted e2e run would rebuild both v2 builds, and a stray server would still fail the run, only with a less clear message.

### D3 URLs in the specs

Replace the literal `localhost:4173` with `localhost:4190` in `e2e/tests` and `e2e/helpers` (one mechanical edit; the specs already use literals for 4174 and 4175). The docs config sets its own `baseURL`. Unit tests and `saved-profile.json` keep 4173: it is data there.

## Risks / Trade-offs

- A hand-started preview on 4190 with an old build passes the guard; the message and the design say so. Playwright's own servers are rebuilt at every start.
- Docs and screenshots that show `localhost:4173` (user guide, Antora) are examples, not the suite's port; they stay.

## Results

(Filled by the developer and QA.)
