## Context

`docs/team/angular-devtools-analysis.md` A4 adopts Angular's "Watch signal" and "Set breakpoint". The UX is fixed in `docs/team/ux/property-watch-and-break.md` (UX). Existing pieces this builds on:

- `src/hook/watch.ts` `createWatcher` already subscribes to every `vm.$observers[prop]` for live inspector updates (`property-changed` push) and owns `setPropertyById`, which writes through `$observers[prop].setValue`.
- `src/hook/tree.ts` emits `tree-changed` with `removed` ids, but only while streaming is on.
- `<property-list>` (`src/sidebar/components/property-list.{ts,html}`) has `.row-action` Copy, `.property-error`, `.changed`, row focus and keydown handling. `<inspector-view>` renders it for both surfaces.
- `IAnnouncer` (`src/sidebar/announcer.ts`) is the shell's polite live region.
- Spike facts (`docs/team/aurelia-capabilities.md` §13): `$observers` is not mangled, `observer.subs.count` is public, the subscriber array inside `subs` is mangled, and the fixture's plain `vite build` is not a real production build (§13.0). The spike did not test A4 itself, so the scope is unchanged.

Contracts follow `docs/team/architecture.md` §4: a pull method on the hook object, `JSON.stringify` arguments, `{ error }` results, and `chrome.*` only in `sidebar-debug-host.ts`.

## Goals / Non-Goals

**Goals:** per-instance, per-property Watch and Break for Aurelia 2. The hook owns the state, and the UI reconciles with it. Both surfaces use the same markup. Behaviour is checked through the real DevTools path where the console or the debugger is involved.

**Non-Goals:** creating observers for unobserved properties (Q3: that would turn a field into a getter/setter on the app's object). Nested paths, computed getters, conditional breaks, a global watch list, "stop all", Timeline logging, persistence across reloads, and Aurelia 1.

## Decisions

### D1. A separate module with its own subscriber per property
New `src/hook/property-watch.ts` exports `createPropertyWatch({ getController, isSelfWrite, pageLog })`, which returns `{ setPropertyWatch, getWatchState, dropComponent }`. It keeps `Map<instanceId, Map<prop, { observer, subscriber, log, break }>>`. Each property gets one subscriber object. Toggling only mutates its `log`/`break` flags and unsubscribes when both are false, so "one subscriber at most" holds by construction. The live-update watcher in `watch.ts` is not reused, because it watches every property for the UI, while the user may watch a property with the panel closed.
*Alternative:* add flags to the `watch.ts` subscribers. Rejected: those exist only while the inspector shows the component, and are torn down on selection change.

### D2. Unobserved means error, never create
`setPropertyWatch` reads `controller.viewModel.$observers?.[prop]`. If it is missing or not subscribable, the result is `{ error: '<prop> is not observed yet' }`. The hook never calls `observerLocator.getObserver` (Q3, decided: no).

### D3. Log format and prefix (Q2)
`pageLog(name + '.' + prop + ':', oldValue, '→', newValue)`, where `name` is `controller.definition.name`. `pageLog` is the shared page-console helper from `console-references` (`src/hook/page-console.ts`, its D1), injected by `install.ts`. It captures the console once at hook install, so an app that wraps `console` later does not change it, and it owns the magenta `%c[Aurelia]%c ` prefix, its style and the `%` escaping. The page therefore receives `console.log('%c[Aurelia]%c counter.value:', style, '', oldValue, '→', newValue)`, and the Console shows `[Aurelia] counter.value: 0 → 1`. This module has no logger or prefix of its own, so Watch lines and "Log to console" lines share one Console filter, `[Aurelia]`. **Q2 is deferred to the PO:** v1 does not add the instance id. The fixture has two `counter`s, so the e2e test watches only one of them and asserts exactly one line. The format leaves room for `counter#aui-7.value` later.

### D4. Break handler and self-write suppression
In the subscriber, `if (entry.break && !isSelfWrite()) { pageLog(label, old, '→', new, HINT); debugger; } else if (entry.log) pageLog(label, old, '→', new)`. `watch.ts` `setPropertyById` sets a module-level `selfWrite = true` around `setValue` or the assignment, in a `try/finally`. Aurelia 2 `SetterObserver.setValue` notifies synchronously outside a batch, so the flag covers the notify. A batched write that notifies later can still pause. This is accepted because the inspector does not batch. A self-write with Break on logs, using the plain log line.
The `debugger` statement must survive minification. Vite/esbuild keep `debugger` unless `drop: ['debugger']` is set. Task 2.4 adds a build check that greps `dist/build/hook.js` for `debugger`.

### D5. Ignore list
`build/hook.js` is built with `sourcemap: false` (`vite.config.mjs` hook mode), fetched by `devtools.ts` and evaluated with `inspectedWindow.eval`, so no `x_google_ignoreList` applies to it. The production-mode e2e Break test (`Debugger.paused`) is the proof. If Chrome skips the pause, the fallback is to add a `//# sourceURL=aurelia-devtools-hook.js` comment, which still is not ignore-listed by default.

### D6. Detach cleanup in two places
1. Lazy: the subscriber first checks `controller.isActive === false` (or that the instance id no longer resolves). If so, it unsubscribes and drops the entry without logging. This also works while DevTools is closed and the tree observer is off.
2. Eager: `install.ts` passes the tree observer's `removed` ids to `dropComponent(id)` (one line where `tree-changed` is emitted), so subscriptions are released even if the property is never written again.
`setPropertyWatch` on a dropped or inactive id returns `{ error: 'Component is detached' }`. The UI counts its own active rows before it shows the stale header and announces "Stopped N watches on <name>: component was detached."

### D7. Snapshot fields
In `install.ts`, the function that builds `IControllerInfo` for v2 calls `annotate(instanceId, viewModel, rows)`, exported by `property-watch.ts`, on the depth-0 `bindables`, `properties` and custom-attribute `bindables`. It sets `watchable`, `watchReason` and `watch` (`getWatchState`, or null). For v1 it sets `watchable: false` and `watchReason: 'Not available for Aurelia 1'`. This is the only `install.ts` change besides exposing `setPropertyWatch` and the `dropComponent` line.

### D8. Types (`src/shared/types.ts`, block `// property-watch-and-break`)
```ts
export interface PropertyWatchState { log: boolean; break: boolean }
export type SetPropertyWatchResult = PropertyWatchState | { error: string };
// on Property (optional, set only on depth-0 rows of v2 components)
watchable?: boolean; watchReason?: string; watch?: PropertyWatchState | null;
watchPending?: boolean; watchError?: string | null;   // UI-only, like isPending/editError
```
Hook method (§4.1 addition): `setPropertyWatch(instanceId: string, prop: string, state: PropertyWatchState): SetPropertyWatchResult`.

### D9. UI: property-list only
- `@bindable watchable = false`. The row shows toggles when `watchable && row.depth === 0 && row.property.watchable !== undefined`, using a `showWatch` field computed in `rows`, so the template has no compound expression. Template state is compared directly (`row.property.watch?.log`) so Aurelia observes it (CLAUDE.md rule).
- `toggleWatch(property, kind)` sets the optimistic `watch` and `watchPending`, then calls `debugHost.setPropertyWatch(owner.instanceId, name, pair)` raced against a 2 s timer. It applies the result, or reverts and sets `watchError`. Retry calls the same function with the stored pair. Announcements go through `IAnnouncer`.
- Header count: `<inspector-view>` owns the section headers, so it gets a getter `watchedCount(list)` per section, plus `watchedLabel` with a container-query variant through two spans (`.watched-long`/`.watched-short`) toggled by `@container` below 240px. No viewport media queries.
- Keys: `onRowKeydown` handles `w`/`b` when no modifier is held, the editor is closed and the row is eligible and available. Toggle buttons use `tabindex="-1"` and `mousedown` focuses the row.
- Stale: `<inspector-view>` already knows `readonly` (detached). It passes `watchable.bind="!readonly"`, and rows render unavailable with "Component was detached". The announcement fires on the transition to stale when the count is greater than 0.
- CSS in `sidebar-app.css`: `.row-action.watch-on` (`--accent`, opacity 1), `[aria-disabled="true"]` at 40% opacity, `.property-row:focus-visible .row-action { opacity: 1 }`, and a `forced-colors` block. No new tokens.

### D10. Pause behaviour (Q1)
It is not known whether `inspectedWindow.eval` answers while the page is paused at a `debugger`. CDP `Runtime.evaluate` on a paused target generally waits until resume. The design does not depend on the answer. `SidebarDebugHost.checkForPropertyChanges` and the panel poll timers get an in-flight guard (skip the tick while the previous call of that kind is pending), so a pause produces one queued call per kind, not one per tick. The e2e test pauses for 3 s, resumes, and asserts that the inspector catches up with no error. The test result answers Q1, and the Architect records it in `docs/team/aurelia-capabilities.md`.

### D11. Tests by layer
| Layer | Where | Covers |
|---|---|---|
| unit | `tests/hook-property-watch.spec.ts` | D1 to D4, D6, D7 with fake observers `{ subscribe, unsubscribe, subs }`, a fake controller `{ isActive, definition, viewModel }`, a spied `pageLog`, and `debugger` checked by stubbing (the hook calls an injected `pause()` that is `() => { debugger; }` in production) |
| unit | `tests/property-list.spec.ts`, `tests/inspector-view*.spec.ts` | D9: toggles, ARIA, keys, pending and timeout (fake timers), error and Retry, unavailable, stale, header count |
| unit | `tests/sidebar-debug-host.spec.ts` | eval string for `setPropertyWatch`, `{ error }` mapping, poll in-flight guard |
| e2e-bridge | `e2e/tests/property-watch.spec.ts` | hook contract via `injectHook` (`subs.count`, detach via `toggled-panel`/`if`), UI rendering, hover and focus visibility, 230px container |
| e2e-devtools | `e2e/tests/property-watch-devtools.spec.ts` | console line via `Runtime.consoleAPICalled`, `Debugger.paused`, edit-without-pause, `W`/`B` inside real DevTools, resume catch-up |
| manual | `docs/user-guide.md` checklist | step-out lands on the writer, AZERTY layout, screen reader, forced colours, both themes |

The `pause()` injection keeps `debugger` out of unit runs (bun would otherwise stop under an inspector). The production build still contains a literal `debugger` (D4 check).

## Risks / Trade-offs

- [DevTools key forwarding is unverified (UX §5)] → The e2e-devtools test presses `w` inside the real panel and asserts the toggle changes and no DevTools action fires. If plain letters are swallowed, the fallback is to drop the keys rather than add a modifier, because the click path stays.
- [The fixture's plain build is not mangled (§13.0)] → The e2e-devtools suite runs against the shared production fixture server (update-highlighting design D9: `build:prod` -> `dist-prod`, `http://localhost:4174`) and says so in the test title. No separate build switch.
- [A batched write can pause from an inspector edit (D4)] → Accepted. The inspector does not batch.
- [Two instances log the same prefix (Q2)] → Deferred to the PO, see D3.
- [Collections mutated in place log the same reference twice] → Accepted (UX §3.2).
- [`isActive` is the public controller API used by `tree.ts`] → No new internal reads. Drift checklist: no `_subs`, `_controller` or other mangled names.

## Migration Plan

Additive. No setting is needed. Rollback means reverting the change. Watches live only in page memory and end on reload.

## Open Questions

- Q1 (Architect): answered by the e2e-devtools resume test (D10). The design holds either way.
- Q2 (PO): instance id in the prefix when ambiguous. Deferred, v1 logs name only.
- Q3 (PO): closed. Never create observers.

## Implementation notes

- D9: `watchable.bind="!readonly"` would hide the toggles on detach instead of showing them unavailable. `<property-list>` therefore gets a second bindable, `detached`, and the inspector binds `watchable.bind="true" detached.bind="readonly"`.
- D10 / Q1: on a Break pause DevTools switches to Sources, which hides the panel and turns streaming off in `devtools.ts`, so the push for the paused write is dropped. `DevtoolsShell` now re-reads the selected component's snapshot once whenever a surface becomes visible and applies the values that differ. The e2e resume test shows the Aurelia panel again before it checks the value. The in-flight guard covers the property poll, the picked-id pull and the Services poll.
- The UI timeout reuses `withinTimeout` from `sidebar-debug-host.ts` (2 s, "The page did not answer in time").
