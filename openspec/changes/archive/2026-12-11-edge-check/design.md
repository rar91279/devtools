# Design

## Context

HEAD `f854b500`. Edge 158.0.4370.61 is installed at `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`. `launchWithDevTools` (`e2e/helpers/devtools-cdp.ts:73-101`) starts Chromium with `--load-extension`, `--auto-open-devtools-for-tabs` and `--headless=new`; `showPanel` (:151) and `inspectInElements` (:190) drive the DevTools front end. The guide's Install is `user-guide.md:49`, with "What the extension does on other pages" at :77. Playwright is 1.62.1.

## Decisions

**D1 Launch.** `launchWithDevTools({ channel: 'msedge' })` passes `channel` to `chromium.launchPersistentContext`. First `--load-extension`; if Edge ignores it (no extension service worker target appears), retry with `--enable-unsafe-extension-debugging` and CDP `Extensions.loadUnpacked` on the browser target from the test. Record which works and the Edge version in Results.

**D2 Spec.** `e2e/tests/edge-devtools.spec.ts`, skipped unless `EDGE=1`, on both fixtures: the detector sets the action icon to the detected state, the Aurelia panel opens through `showPanel`, the tree lists `user-card`, and `inspectInElements` shows the component in the Elements pane. v1 runs once (no hook code).

**D3 Docs.** Install gains "Microsoft Edge: load the same `dist` folder in `edge://extensions` with Developer mode on; checked with Edge 158." and the Antora index page the same, in the same commit as the spec.

**D4 Fallback.** If neither launch path works headless, #114 goes back to the user with a two-minute check by hand (load `dist` in `edge://extensions`, open DevTools on the fixture, see the Aurelia panel and the tree), the sentence waits, the delta spec is removed, and burn-down (b) gains #114. Recorded default (user 2026-12-11): an opt-in `EDGE=1` spec, falling back to a manual user check if Edge will not load the build.

## Risks / Trade-offs

- [Edge policy or flags block unpacked extensions headless] D1's second path, then D4.
- [Edge's DevTools front end differs] Only visible text and targets are asserted, as in the Chrome specs.

## Results

- **Launch path:** the first one. Playwright `channel: 'msedge'` with the usual `--load-extension`, `--auto-open-devtools-for-tabs` and `--headless=new` loads the unpacked `dist` in Edge; `Extensions.loadUnpacked` was not needed, and D4 did not apply.
- **Version:** `/json/version` reports `Edg/158.0.4370.61`. The spec asserts the `Edg/` prefix, so a run that silently falls back to Chromium fails; it did fail that way (2/2, "Chrome/151.0.7922.34") with the channel removed, which was the failing check of task 1.1.
- **Passes:** `EDGE=1 ... edge-devtools.spec.ts --repeat-each=3`: 6/6 on both fixtures (detector popup `enabled-v1`/`enabled-v2`, `user-card` in the panel tree, `user-card` in the Elements pane). Without `EDGE` both tests skip.
- **Deviation:** D2 said v1 runs once; both fixtures ran three times in the repeat run since the spec is opt-in and short (about 9 s for both).
- No Edge-specific code; the extension needed no change.
