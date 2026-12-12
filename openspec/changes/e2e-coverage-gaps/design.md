# Design

## Context

HEAD `10409a92`. `open-template-devtools.spec.ts:43-50` expects `Template: user-card.html` against the preview (4173) and production (4174) builds only. The v2 fixture has `"dev": "vite"`. Ports in use: 4173, 4174, 4175 (`e2e/playwright.config.ts`), 4176 (`e2e/docs/playwright.config.ts`), 4177 (`e2e/compat`), 4180/4181 (the user's, forbidden). `open-in-aurelia-panel-devtools.spec.ts:42-45` already reads the front end's selected panel over CDP (`SELECTED_PANEL`) after Open in Aurelia panel and records `switched` as a test annotation; it shows the panel itself when headless kept Elements.

## Decisions

**D1 Dev server (1).** In the new `describe`, `beforeAll` spawns `bun x vite --port 4178 --strictPort` in `e2e/fixtures/aurelia-app` and waits for the URL; `afterAll` kills the process tree. The default `webServer` list and the other specs do not change. The first task greps every Playwright config and spec for 4178.

**D2 Count (2).** `--repeat-each=20` per fixture, headless; count the annotations from the JSON reporter. A switch on any run: find the condition (for example the panel shown once before) and assert `SELECTED_PANEL` ends with `Aurelia` on that path. No switch: the count goes under Results and the backlog row keeps "not automatable headless" (recorded default, ASK USER 4).

## Risks / Trade-offs

- [Dev server start time and flakes] One spec only; it must pass 5/5 alone and once in the full suite.
- [A stray dev server] `afterAll` kills it; the task checks no process listens on 4178 after the run.

## Results

- (1) The dev-server case passes 5/5 alone (the whole spec 20/20 with `--repeat-each=5`), and nothing listens on 4178 afterwards. First run without a server: red at `goto`. Then red on the page itself: the `vite` dev server keeps esbuild's `esnext` target, so the TC39 decorators reached Chrome unlowered ("Invalid or unexpected token" in every decorated module). The fixture's `vite.config.ts` now sets `esbuild.target` to `es2022` for `serve` only; the builds do not change.
- (2) `--repeat-each=20` headless: Aurelia 2 0 of 20 switched, Aurelia 1 0 of 20 switched (all 40 passed through the "test showed the panel" path). No switch, so the backlog row records "not automatable headless" and stays open as a manual check.
