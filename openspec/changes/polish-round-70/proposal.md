## Why

The round 69 UX/DevEx review left small rows the round 69 PO recorded but did not pick (backlog "Round 69", group B "Not picked this round"), and round 69 QA's ponytail review left two leftovers. Each is a few lines, needs no hook bytes and makes a header, fact or label read like the rest of the panel.

Feature id: `polish-round-70` (round 70 groups B and C). Dependencies: `tab-review-round-69`, `round-68-leftovers` (archived). 0 hook bytes.

## What Changes

Group B (UX review rows, checked on HEAD `b7e3be11`):
- O2 Overview: the facts list starts at the same inset as the section header and the "No router, no store" and "This page" lines (today 8 px against 12 px).
- O3 Overview: the Store fact reads "1 store · default" ("2 stores · default, cart"), not "Store default".
- I1 Inspector Computed: "get" and "get set" sit in one place for every row, muted right after the name or value.
- S1/S2 Services: the detail header names the container ("singleton · created · in Root container"); when the Registration section would hold only the key kind and no "Registered in" list, the key kind joins the header ("… · class") and the section is not shown.
- R1 Resources: the detail header shows a summary after the name ("custom element · 2 rendered").
- RT2 Router: Route fact labels in sentence case ("Path", "Final path", "Component", "Title").

Dropped as done: I2 star toggle look (the inspector's `star-btn` is shared by the Elements pane and the panel; both show ☆ unstarred and ★ starred, `elements-pane.png` and `more-actions.png` match).

Group C (round 69 QA ponytail leftovers):
- `PLUGIN_TABS` in `overview-tab.ts` maps a plugin name to its tab id only; the link title uses the name.
- Profiler narrow list: the stacked Activities list starts 3 rows high by default but can be dragged taller, and the separator's `aria-valuenow` reports the real size. `split-pane` gains an optional stacked default in px; the CSS cap that fought the inline `--split-start` goes.

Not changed: U1-U4 and the warning-capture question stay open with their defaults (no Refresh move, Components fallback, no first-run hint, plain Renderers fact, warnings only while recording).

## Capabilities

### Modified Capabilities
- `overview-tab`: Store fact wording, facts inset.
- `component-inspector`: Computed kind place.
- `services-tab`: header summary with container and, when alone, key kind.
- `resources-tab`: detail header summary.
- `panel-router-tab`: Route fact labels.
- `profiler-tab-ui`: narrow list default and drag.
- `split-pane`: optional stacked default size.

## Impact

- `src/panel/tabs/overview-tab.ts|html|css`, `src/sidebar/components/inspector-view.html` and `src/sidebar/styles/inspector-internals.css`, `src/panel/tabs/services-tab.ts|html`, `src/panel/tabs/resources-tab.ts|html|css`, `src/panel/tabs/router-tab.ts`, `src/sidebar/components/split-pane.ts`, `src/panel/tabs/profiler-tab.html|css`.
- Tests: unit specs of those tabs and `split-pane`; e2e selectors reading the Router facts (`path`), the Overview Store text, the Services header text and the Profiler narrow height (written, not run).
- Docs: `docs/user-guide.md` and the Antora pages for Overview, Services, Resources, Router and Profiler; screenshots are QA's.
