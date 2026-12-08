# RC1 QA report (round 22 item 11, `rc1-qa`)

Date 2026-12-08. Build `2.0.0-rc.1` (`package.json` `2.0.0-rc.1`, `manifest.json` `version` `2.0.0`, `version_name` `2.0.0-rc.1`). Every check ran on the product code of `6bfe41f`; the commits after it change only fixture hint text, images and docs (`git diff 6bfe41f -- src manifest.json package.json vite.config.mjs` is empty). Headless, never `HEADED`, never ports 4180/4181. Nothing was tagged, pushed or uploaded.

**Result: passed. RC1 is ready.** No blocking defect; no round 22 item 12.

## D1 checks

| Check | Result |
| --- | --- |
| `bun test` | 2783 pass, 0 fail (118 files) |
| `bun run lint` (ESLint, HTMLHint, tsc) | exit 0, zero warnings |
| `bun run build` | done; `dist/` current |
| Fixture builds | v2 `build` (`dist`) and `build:prod` (`dist-prod`), v1 `build`: all built; no fixture `bun.lock` names the private registry |
| Full Playwright, once, no rerun | 560 passed, 1 skipped (the opt-in soak), 0 failed, 15.3 min; includes the production e2e on port 4174 |
| Aurelia 1 specs (`aurelia1-devtools`, `aurelia1-hook`) three times | 129 / 129 passed |
| Docs screenshots (default) | 18 passed; 17 images changed by the fixture component count (40 to 41), the Memory counts, bundle names, timestamps and timings; looked at, no defect; committed (`21db48f`) |
| Store images (`STORE=1`) | 6 passed, all six sizes checked; `2-timeline.png` and `3-profiler.png` changed by timestamps and timings only; committed (`0818d24`) |
| Soak, `SOAK_MINUTES=10` | passed in 9.5 min (readings below) |
| Pre-hook | `dist/build/prehook.js` 3753 bytes (limit 3840) |
| `openspec validate --specs --strict` | 46 passed, 0 failed |

### Soak readings (one per minute)

Tree refresh 9-650 ms with 41 rows and 0 stale rows every minute; Timeline 500 / 500 in the page and in the panel; Messaging 500; Profiler activities 2-19, spans 0, measures 0; page heap 8.0-9.0 MB; panel heap 66-126 MB, up and down with no growth (minute 10: 70 MB); interactions 0. Same picture as the round 21 soak.

## D2 measurements (recorded only)

Median of 7 runs, page `performance.now` around the clicks, headless, real DevTools with the panel open.

**Store dispatch cost** on the v2 fixture `?bigstate` after one "Add big state" (a 1.5 MB state), 100 Store increments:

| | Two runs |
| --- | --- |
| No extension, no DevTools | 1.1-1.3 ms |
| Store tab recording | 116-125 ms (about 1.2 ms per dispatch, the snapshot of the 1.5 MB state) |
| Store tab paused | 1.1-1.8 ms |

Pause removes the cost, as designed. Recording cost scales with state size; the 8 MB budget bounds memory, not time.

**Recording cost**, 500 counter clicks:

| | v2 | v1 |
| --- | --- | --- |
| No extension, no DevTools | 2.2-2.3 ms | 2.1 ms |
| DevTools open, no extension | 3.8 ms | 3.0 ms |
| Extension, panel open, idle | 6.1-7.0 ms | 5.9-7.1 ms |
| Timeline recording (all five layers) | 7.7-12.1 ms | 7.9-8.4 ms |
| Round 21 build `6babdf4`, idle / recording (same method, for comparison) | 5.9 / 6.9 ms | 6.7 / 8.1 ms |

This QA measured with the panel open and streaming, so the idle numbers are higher than the earlier rounds' (2-3 ms, a different setup). Against the round 21 build measured the same way, round 22 adds no measurable cost.

## D3 walkthrough gaps

Screenshots kept in the scratch folder, not in the repo.

- **Popup.** The service worker's `chrome.action.getPopup` for the tab: v2 fixture `enabled-v2.html`, v1 fixture `enabled-v1.html`, `about:blank` `missing.html`. Each popup reads in plain words ("Aurelia 1 detected on this page. Open DevTools (F12) and select the Aurelia panel. The Elements panel also has an Aurelia pane.").
- **Store and Messaging with traffic** (`?soak`, 30 s): the Store log holds 300 rows and keeps up, the selected row's Changes show `count 308 → 309`; Messaging shows its 500-message cap, newest first, each `counter:changed` with 0 subscribers marked. No exception and no `console.error` in the panel.
- **Plugins on `?plugins`**: Cart (page-API plugin, its Items row and Add item), i18n and Dialogs (built-in). No error.
- **Elements pane at 200 px** (Elements sidebar set to 200 px in real DevTools): no sideways scroll (scroll width 199 = client width), names and values truncate with an ellipsis, the search field and settings button stay visible. No error.
- Found: both fixture hints still told testers to press the removed Store **Reset** (Shift+R). Fixed in `482c068` (fixture text only).

## D4 package check

`dist/` zipped as `aurelia-devtools-2.0.0-rc.1.zip` in the session scratch folder: 376,583 bytes, 25 files, 1,343,032 bytes unpacked. No source maps, no `e2e`, `tests`, fixture or `.ts` files. `manifest.json` has `version` `2.0.0` and `version_name` `2.0.0-rc.1`, no `permissions` key, three host permissions. The unpacked `dist/` loaded in every e2e run above. Not uploaded.

## Defects

| # | Defect | Status |
| --- | --- | --- |
| 1 | Fixture hints (v2 and v1) name the removed Store Reset | fixed, `482c068` |

None blocking. Earlier known limits stay as written in `backlog.md` (Post-RC1) and in the guide's Known limitations, among them the rare false leak report (`leak-check-recheck`), which did not show in this run.

## D5 manual checklist for the user

The `backlog.md` "Waiting" items 1-6. Each one is "RC1 can ship: yes".

1. **JetBrains refusal split** (deferred 2026-12-07). In WebStorm with "Allow unsigned requests" off, then on (Tools > Web Browsers and Preview), press Open in editor on a component; note what the extension says each time. Ideally try with a different project open in WebStorm than this repo. Then `save-page-and-ide-refusal` tasks 2.1-2.2.
2. **VS Code link from the link handler.** Done 2026-12-07.
3. **Live theme switch.** Done 2026-12-07.
4. **Real Chrome 158 and WebStorm.** Chrome half done 2026-12-07; the WebStorm half is item 1.
5. **DevTools zoom.** Done 2026-12-07.
6. **Screen-reader pass** (deferred 2026-12-07: no screen reader available on the team). With Narrator or NVDA: tab through the panel tabs, the component tree (arrow keys), the inspector rows and the Settings page; each control should announce its name and state. RC1 ships with the automated aria checks only.

Optional before cutting RC1: load the unpacked `dist/` in your own Chrome once, open the Aurelia panel on the app you work on, and click through the nine tabs.
