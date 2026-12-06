## Why

The user put the Aurelia 1 Profiler in round 12 ("Aurelia 1 waterfall and leak check in round 12? yes"), and round 12's feedback items pushed it out. Today the Profiler tab is left out on Aurelia 1 and `startProfiling` answers `unsupported`, so an Aurelia 1 user cannot see which component, hook or request makes a navigation slow (backlog round-12 items 1 and 2).

Roadmap feature id: `aurelia1-profiler` (roadmap "Next: round 13", item 4; architecture §19 R13-4; `profiler-rethink.md` §7).
Dependencies: `aurelia1-navigation-rows` (navigation spans from the same v1 tap).

## What Changes

- While recording on Aurelia 1, the hook wraps the v1 `Controller.prototype` `bind`/`attached`/`detached`/`unbind` for activate and deactivate spans, the view-model prototype hooks `bind`, `attached`, `detached`, `unbind` (Hooks) and `canActivate`, `activate`, `canDeactivate`, `deactivate` (Router hooks), and restores them on stop.
- Navigations from the v1 router tap; requests through the existing fetch and XHR wrappers with the running v1 hook as owner.
- The Profiler tab is shown on Aurelia 1; the "The Profiler needs Aurelia 2" notice goes; the legend lists only the row types the profile has.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: MODIFIED "Profiling hook contract v3"; ADDED "Aurelia 1 spans", "Aurelia 1 activity fallback name".
- `profiler-tab-ui`: REMOVED "Aurelia 1 Profiler notice"; ADDED "Legend lists the row types present".
- `devtools-panel`: MODIFIED "Tabs the page can use" (Profiler on Aurelia 1).

## Impact

`src/hook/profiler.ts`, `src/hook/vm-hooks.ts` (wrap-and-restore helper), `src/hook/v1.ts`, `src/hook/requests.ts` (owner from the shared stack, no change expected), `src/panel/panel-app.ts`, `src/panel/tabs/profiler-tab.*`, `profiler-waterfall.*`; v1 fixture: `server.ts` answers `GET /api/users/<id>` with JSON and `user-detail` gets an `activate(params)` that fetches it; specs, user guide "Profiler tab" and "Aurelia 1 limitations", Antora `profiler.adoc`, `aurelia-1.adoc`.
