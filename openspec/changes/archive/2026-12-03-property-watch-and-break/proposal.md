## Why

Finding the code that writes a view-model property is the most common Aurelia debugging chore, and today it means adding `console.log` or a setter by hand. Angular DevTools solves this with "Watch signal" and "Set breakpoint". Aurelia already keeps one observer per observed property in `vm.$observers`, and subscribing to that observer gives the same two actions at low cost (analysis A4, roadmap "Next: inspired by Angular DevTools" #2, P1, S).

## What Changes

- Feature id `property-watch-and-break` (analysis `docs/team/angular-devtools-analysis.md` A4, roadmap "Next" #2). Dependencies: `console-references` (the `pageLog` helper in `src/hook/page-console.ts` and the `[Aurelia]` prefix; land it first). Merged: `controller-component-tree` (`aui-N` ids, `tree-changed` push, `setPropertyById` in `src/hook/watch.ts`), `aurelia-panel-shell` (live region, inspector shared by both surfaces). The spike (`docs/team/aurelia-capabilities.md` §13) did not cover A4 and did not reduce its scope. It confirms that `$observers` and the public `subs.count` survive `--mode production` (§13.2) and that the e2e fixture must be built with `--mode production` to claim production coverage (§13.0).
- New page-side module `src/hook/property-watch.ts`: `setPropertyWatch(instanceId, prop, { log, break })` subscribes to or unsubscribes from `vm.$observers[prop]`. Watch logs `[Aurelia] <component>.<prop>:` followed by the old value, `→` and the new value as separate console arguments, through the shared `pageLog` helper from `console-references` (`src/hook/page-console.ts`), so it uses the same prefix, style and captured console as "Log to console". Break logs one line that says how to step out, then runs `debugger`. Writes made by the inspector's own `setPropertyById` log but never pause.
- Component snapshots gain per top-level property `watch`, `watchable` and `watchReason`, so the UI never inspects `$observers` itself. Unobserved properties are reported as "not observed yet". The hook never creates observers (Q3).
- Watches belong to the component instance in the page: they survive tree refreshes, reselection and switching between panel and sidebar, and they are removed when the component detaches.
- `<property-list>` gains a `watchable` bindable and two `.row-action` toggles (Watch, Break) on top-level rows of Bindables, Properties and custom-attribute bindables. It also gets a "N watched" section count, plain `W`/`B` keys on a focused row, and the pending, error, unavailable and detached states from `docs/team/ux/property-watch-and-break.md`. No new component and no new tokens.
- The page console and the debugger pause are verified over CDP through the real DevTools path (the `e2e/tests/store-devtools.spec.ts` pattern), on a `--mode production` fixture build.
- Aurelia 1: Not supported in this version. Toggles are shown as unavailable with the title "Not available for Aurelia 1". Everything else works as before.

Out of scope (named, not built): a list of all watches across components, "stop all", conditional breaks, nested paths, computed getters, Context/Controller rows, Timeline logging, watches that survive a page reload.

## Capabilities

### New Capabilities
- `property-watch-and-break`: per-property Watch (console log of changes) and Break on change for Aurelia 2 view-model properties. Covers the hook contract (subscribe, unsubscribe, log format, break suppression for own writes, cleanup on detach, snapshot fields) and the shared `property-list` UI (toggles, badge and count, keyboard, states, accessibility).

### Modified Capabilities
<!-- none: component-inspector and component-live-state requirements are unchanged; property-list only gains an opt-in bindable -->

## Impact

- Page side: new `src/hook/property-watch.ts`. `src/hook/watch.ts` (`setPropertyById` marks its own writes). `src/hook/install.ts` gets two lines: it exposes the method and adds the snapshot fields.
- Contracts: `src/shared/types.ts` gets the `// property-watch-and-break` block (`PropertyWatchState`, `SetPropertyWatchResult`, and optional `watch`, `watchable` and `watchReason` on `Property`).
- UI: `src/sidebar/sidebar-debug-host.ts` (`setPropertyWatch` wrapper), `src/sidebar/components/property-list.{ts,html}`, `inspector-view.html` (`watchable.bind`) and `src/sidebar/sidebar-app.css`.
- Tests: `tests/hook-property-watch.spec.ts`, `tests/property-list.spec.ts`, `tests/sidebar-debug-host.spec.ts`, and the new e2e suites `e2e/tests/property-watch-devtools.spec.ts` (real DevTools over CDP) and `e2e/tests/property-watch.spec.ts` (panel-bridge, UI only).
- No new dependencies. No manifest or build changes.
- Open for the PO: Q2 (adding the instance id to the log prefix when two instances share a name) is deferred. v1 always logs `<name>.<prop>` (design D3).
