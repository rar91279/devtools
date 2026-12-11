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

To be filled by the build: the four answers with evidence on both fixtures, the go/no-go and, on go, the round 34 item 1 plan.
