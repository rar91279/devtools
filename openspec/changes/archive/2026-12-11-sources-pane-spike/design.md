# Design

## Context

HEAD `f854b500`. `src/devtools/devtools.ts:203-206` creates the Elements pane with `chrome.devtools.panels.elements.createSidebarPane`; no code uses `chrome.devtools.panels.sources`. The row text (`724a858` R8-8) asks for a pane showing the last selected component in compact mode, with the empty state "Shows the component last selected in the Aurelia panel or the Elements pane.". The real-DevTools helpers are in `e2e/helpers/devtools-cdp.ts` (`launchWithDevTools`, `frontend`, `showPanel`).

## Decisions

**D1 Throwaway registration.** The spike pane is registered next to `devtools.ts:203-206` behind a test-only build flag (for example `SPIKE_SOURCES=1` read by `vite.config.mjs`) or in a local, uncommitted build. The flag and the code are removed before the item's last commit, so `dist/` is byte-identical to the starting build.

**D2 Pausing.** The e2e pauses the page with CDP `Debugger.enable` and `Debugger.pause` (or a breakpoint by URL in a component method) from the test's own CDP connection to the page target. Test-only; the product still uses no `chrome.debugger`.

**D3 Evidence per question.** Each answer cites e2e output or a screenshot, on the v2 and v1 fixtures:
- Q1: the pane's title appears in the Sources sidebar tabs of the front end (`frontend(port)` text search).
- Q2: while paused, the pane runs `inspectedWindow.eval('typeof __AURELIA_DEVTOOLS_GLOBAL_HOOK__ + ":" + (typeof this)')` and a hook read of the selected component; record whether it returns before or after Resume, and whether it sees a paused frame's local.
- Q3: a counter of stream messages received by the pane while paused, compared after Resume.
- Q4: whether `chrome.devtools.panels.sources.onSelectionChanged` (or any other event available without `chrome.debugger`) fires on pause; otherwise the pane only shows the last selected component.

**D4 Go/no-go rule.** Go if Q1 holds and Q2 returns the hook's answer while paused (the pane can show the last selected component's values at the pause). Q3 and Q4 shape the pane's behaviour (live updates, an "at pause" refresh) but do not block. No-go otherwise; #89 closes with the reason. Recorded default (user 2026-12-11): the spike ships nothing; a go plans the pane as round 34 item 1.

## Risks / Trade-offs

- [Headless front end differs from headed] The answers are taken headless (never `HEADED`); a difference is named in Results and left to the round 34 build.
- [Spike code left in the build] The last task compares `dist/` with the starting build byte for byte.

## Results

Built 2026-12-11 on HEAD `55864b7b`, headless real DevTools (Chrome for Testing as installed by Playwright), on the v2 fixture (4173) and the v1 fixture (4175).

**Method.** The throwaway registration was one uncommitted line at the end of `src/devtools/devtools.ts` (`chrome.devtools.panels.sources.createSidebarPane('Aurelia', (pane) => pane.setPage('../spike-sources.html'))`). Its page, `spike-sources.html` and `spike-sources.js`, was written into `dist/` after the build and never lived in the repo. The page counted `au-devtools:events` messages from the inspected tab, logged `chrome.devtools.panels.sources.onSelectionChanged`, and exposed `inspectedWindow.eval` with its timing. The spike e2e (`e2e/tests/sources-pane-spike-devtools.spec.ts`, removed again, see 4.1) did the following:
1. Opened the Sources panel and clicked the pane's tab in the front end.
2. Connected to the pane's iframe target.
3. Set `Debugger.setBreakpointOnFunctionCall` on the app's `increment` view-model method from its own CDP connection to the page (test only).
4. Posted one empty hook batch, then clicked `.increment-btn`.
5. Paused, read from the pane for 1.5 s, resumed and read again.

Before the registration existed, the e2e failed at step 1 because there was no "Aurelia" tab in Sources (task 1.2). It passed 6/6 with the registration (`--repeat-each=3`, both fixtures).

**Q1, the pane: yes.** `createSidebarPane` in Sources adds an "Aurelia" tab to the same tabbed pane as Scope and Watch. A front-end text search found the tab titles `Scope`, `Watch` and `Aurelia`. The pane's page loads as its own iframe target once the tab is shown.

**Q2, eval while paused: yes, in the paused frame.** The pane's hook read returned in 17-101 ms while the page stayed paused in `increment()`. It did not wait for Resume. Results of the hook read `getCustomElementInfo(.increment-btn)` on both versions:

| | `this === window` | `typeof arguments` | `counter` |
| --- | --- | --- | --- |
| Before the pause | true | `undefined` | 0 |
| While paused in `increment()` | false | `object` | 0, the value at the pause, before `counter++` ran |
| After Resume | true | `undefined` | 1 |

So `inspectedWindow.eval` runs on the paused (selected) call frame, not in the global scope. Page globals such as `__AURELIA_DEVTOOLS_GLOBAL_HOOK__` still resolve, but a frame local with the same name as a global the expression uses would shadow it.

**Q3, stream while paused: nothing arrives until Resume.** The batch posted just before the pause reached the pane 0 times during the 1.5 s pause and once right after Resume, on both versions. The page's main thread is stopped, so neither the hook nor the content script runs. Live updates stop during a pause, and the pane has to read on demand.

**Q4, knowing about the pause without `chrome.debugger`: yes, through `sources.onSelectionChanged`.** It fired once when the pause opened the paused location, with the source-mapped place: `http://localhost:4173/src/app.ts` line 98 on Aurelia 2, and `webpack://aurelia1-e2e-fixture/src/app.js` line 110 on Aurelia 1. It did not fire on Resume. Not checked: whether opening a file by hand fires it too. It most likely does, which only costs one extra read.

**Headless only.** No headed run was made. The round 34 build's e2e stays headless as well.

### Decision: go (D4)

Q1 holds, and Q2 returns the hook's answer while paused. #89 is built as round 34 item 1, `sources-pane`.

### Round 34 item 1 build outline (`sources-pane`, M)

- **Surface:** a third `DevtoolsShell` surface `sources.html`, wired like `sidebar.html` and registered in `devtools.ts` next to `createElementsSidebar` with `chrome.devtools.panels.sources.createSidebarPane('Aurelia', ...)`. It needs no manifest change and no permission.
- **Content:** the component last selected in the Aurelia panel or the Elements pane, in the compact inspector layout the Elements pane already uses (container queries). Empty state: "Shows the component last selected in the Aurelia panel or the Elements pane." The devtools page already brokers messages between surfaces (`surfaceFrames`, `deliverOpen`); it keeps the last selected component id per inspected tab and hands it to the new surface.
- **Refresh:** read on `onShown`, and on every `sources.onSelectionChanged`. That event fires at each pause, so the values shown are the values at the pause. Stream updates resume on their own after Resume. During a pause there is no live update and the pane does not claim one.
- **Paused-frame scope (the build's main risk):** while paused, every shell expression runs in the paused frame. The build checks that the reads and writes the compact inspector uses reach page state only through the hook global, and adds a test with a paused frame that has locals named `window`, `document` and `hook`. An edit while paused is written at once, but the page re-renders only after Resume. The build either says so next to the edit or keeps the pane read-only while paused. It chooses with the Project Owner.
- **Both fixtures:** the same e2e on v2 and v1, pausing through CDP from the test, as in this spike.
- **Not checked by the spike, for the build to check:** iframe apps (`frameURL` evals while the top frame is paused); switching frames in Call Stack (an eval most likely follows the selected frame); a file opened by hand firing `onSelectionChanged`.
