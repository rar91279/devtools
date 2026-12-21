## Why

Round 83 carry-over (round 82 QA in `docs/team/roadmap.md`, not passed): two open Router defects of `router-history-and-header`, the ponytail review's nice-to-have 4 and its process finding 3.

## What Changes

- Defect 1: the current path button in the Navigate row no longer shrinks before the input does ("/about" read "/ab…" at 1280 px). `.router-current` gets `flex: 0 0 auto` and keeps `max-width: 40%`, so it is cut with an ellipsis only in a narrow panel.
- Defect 2: an older History row for the home route (the "/" page load) selects the home route instead of announcing "No route matches this navigation now.". `routeForPath` keeps a lone "/" (the hook's `testRoute` already strips leading slashes and rejects only an empty string), so the Timeline "Show in Router" fallback that shares it is fixed too. 0 hook bytes.
- Review 4: a slow interaction's Sources button names the script file in its title ("Open slowClick in Sources (app.js)"), as the Long frames title already does.
- Review 3 (process): a developer who renames a shown row greps the old text's shape in `e2e/` (`'<hook>()'`, `/^<hook>\(\)/`), not one example word. Written into this change's tasks and the roadmap testing rule.

## Capabilities

### Modified Capabilities
- `panel-router-tab`: the path button keeps its width; the home route from History.
- `profiler-tab-ui`: the interaction script's file in the Sources title.

## Impact

`src/panel/tabs/router-tab.ts|css`, `src/panel/tabs/profiler-tab.ts`, unit specs, an e2e width check. `router-history-and-header` stays open until QA ticks its 4.1 after this item. Aurelia 1 and 2.
