# Design

## Context

Commands: `bun test`, `bun run lint`, `bun run build`; v2 fixture `build` and `build:prod` (`dist-prod`, production e2e on port 4174); `bun run test:e2e` style Playwright runs with `--config=e2e/playwright.config.ts`; Aurelia 1 specs; `e2e/docs/screenshots.spec.ts` (default and `STORE=1`); `bun run e2e:soak` (`SOAK_MINUTES=10`); pre-hook size test (≤ 3840 bytes).

## Decisions

**D1 Checks, in order**: unit (count recorded), lint, build, fixture builds (both), full Playwright once, Aurelia 1 specs three times, docs screenshots (changes beyond noise are defects), `STORE=1` images regenerated and committed, soak ten minutes (readings in the report), pre-hook bytes, `openspec validate --specs --strict`.

**D2 Measurements, recorded only**: Store dispatch cost with recording on and paused on a 1 MiB state (median of 7, page `performance.now` around 100 dispatches, fixture `?bigstate`); recording cost as earlier rounds (500 counter clicks, median of 7).

**D3 Walkthrough gaps** (round-11 candidate 9): popup on both fixtures, Store and Messaging with traffic (`?soak` for 30 s), Plugins on `?plugins`, a 200 px Elements pane; screenshots in the scratch folder, findings in the report.

**D4 Package check**: zip `dist/` as `aurelia-devtools-2.0.0-rc.1.zip` in the scratch folder; list its files: no `e2e`, `tests` or fixture files, manifest version pair as `rc1-version`, size recorded; load the unpacked `dist/` once more (the e2e harness does).

**D5 Manual list for the user**: the `backlog.md` "Waiting" items 1-6, each with its steps and "RC1 can ship: yes".

**D6 Gate.** Pass when every check of D1 is green and D4 holds; then the roadmap round 22 status line says "RC1 ready" with the commit hash. A failing check is a defect: fixed in this item or round 22 item 12.

## Copy

None.

## Risks

- The soak takes ten minutes of headless Chrome; run it alone, after the full suite.

## Build notes

- Every check ran on the product code of `6bfe41f`; later commits change only fixture hint text, images and docs. Results in `docs/team/qa-rc1.md`.
- D2: no earlier benchmark script was in the repo, so the measurements used throwaway specs (kept out of the repo). They measure with the panel open and streaming, so idle numbers are higher than earlier rounds'; the round 21 build `6babdf4` was measured the same way for comparison and costs the same.
- D3: the 200 px pane is real DevTools with the Elements sidebar set to 200 px; the popups were checked through `chrome.action.getPopup` for the tab, since a headless run cannot click the toolbar button.
- The one defect (the removed Store Reset in both fixture hints) is fixed in `482c068`; no round 22 item 12.
- `openspec-closeout` was archived here after its approving review (`a075b0c`).
