# Tasks

Test-only item. E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v2 fixture (`dist` and `dist-prod`) after a fixture change. Record the unit count and `dist/build/prehook.js` size first; both stay unchanged.

## 1. Fixture

- [ ] 1.1 `?bigstate` and, if missing, the `window.pageCache` holder under `?leak`; `/isolated/` headers in the fixture's preview server config; rebuild; default suite and screenshots unchanged.

## 2. Cases (each written failing first against a wrong expected text, then corrected)

- [ ] 2.1 (a) Store budget and too-large.
- [ ] 2.2 (b) Reload to an ancestor.
- [ ] 2.3 (c) Retaining path.
- [ ] 2.4 (d) Slow interaction Open in Sources.
- [ ] 2.5 (e) Page memory on `/isolated/`.
- [ ] 2.6 (f) Ctrl+wheel zoom inside real DevTools.
- [ ] 2.7 (g) Aurelia 1 template-controller row hover.

## 3. Close

- [ ] 3.1 The seven cases green three times in a row; full Playwright suite once; Aurelia 1 specs three times.
- [ ] 3.2 `openspec validate e2e-gaps --strict`.
- [ ] 3.3 Senior Engineer review.
