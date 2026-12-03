# Design

## Context

- The Timeline (`src/hook/timeline.ts`) already patches, through instances and `wrapOnce`, `ListenerBinding.handleEvent` (plus `click.dispatch` bindings), `EventAggregator.publish` (which also carries `au:router:*` navigation messages), `Controller.activate/deactivate` (custom elements only), and on v1 `history.pushState/replaceState` plus `popstate`. Every wrapper is gated by one flag, and patches install lazily on `configure`, on tree change (`onTreeChanged`) and when apps appear.
- `src/hook/store.ts` attaches to each `@aurelia/state` store. `store.dispatch(action)` returns `void | Promise<void>` (`tmp/aurelia/packages/state/src/store.ts:139`).
- Spike §13.3: `performance.measure(name, { start, end, detail: { devtools } })` with numeric times works in Chromium 151, `clearMeasures(name)` empties the entry, and Chrome < 128 ignores `detail`. DevTools draws custom tracks only with "Show custom tracks" on.
- UI: `settings-popover` + `applySetting/restoreSettings/syncSetting` in `src/sidebar/devtools-shell.ts`, prefs in `src/sidebar/preferences.ts`. Both the panel and the sidebar extend `DevtoolsShell`, so one shell change covers both surfaces.
- UX spec `docs/team/ux/performance-track.md` is binding for labels, colours, states and a11y.

## Goals / Non-Goals

**Goals:**
- An opt-in "Aurelia" track group in Chrome's Performance panel with five tracks: Events, Components, Router, Store and Messages.
- Reuse the Timeline patches. While both features are off, the cost stays one flag check per call.
- One shell setting in both surfaces, with the error, unsupported-browser and Aurelia 1 states, resent after navigation.

**Non-Goals:**
- An in-panel flame graph (`profiler-tab`, A6), driving Chrome's recorder, export, `console.timeStamp`, a gear badge, a shortcut.
- Capturing spans from before the hook is evaluated. That would need the prehook to patch the framework. The limit is documented and asserted, not fixed.

## Decisions

### D1. Contracts (architecture §4 / §4.1)
`src/shared/types.ts` additions:
```ts
// performance-track
export interface PerformanceTrackConfig { enabled: boolean; version: 1 | 2 | null }
// AureliaHooks (optional member)
configurePerformanceTrack?(cfg?: { enabled?: boolean }): PerformanceTrackConfig | HookCallError;
```
This is a pull method only. No `HookEventKind` is added, because nothing is pushed to the UI. The section 4.1 table in `docs/team/architecture.md` gets a `performance-track` row.

### D2. Hook: emitter module plus Timeline gating
- New `src/hook/performance-track.ts` exports `createPerformanceTrack({ perf })`, where `perf` is `Pick<Performance, 'measure' | 'clearMeasures' | 'now'>` so it can be injected in tests. It returns `{ on: boolean, now(), span(track, name, start, end, extra) }`. The module also holds pure label builders: `eventLabel(type, handler)` (60-char cut), `componentLabel(name, hook)`, `routerLabel(path, failed)`, `storeLabel(action)` and `messageLabel(channel)`.
  - `span` calls `perf.measure(name, { start, end, detail: { devtools: { dataType: 'track-entry', trackGroup: 'Aurelia', track, color, tooltipText, properties } } })` and then `perf.clearMeasures(name)`, both inside `try/catch`, so a failing measure never breaks the app.
  - `properties` is an array of `[key, string]` pairs, which is the format Chrome's extensibility API expects.
- The clock is `performance.now()` (relative), not the Timeline's `timeOrigin + now()`, because `measure` takes relative times.
- `createTimeline` gets an optional `track` dep and exposes `configurePerformanceTrack`. Internally, the flags split into `rec` (Timeline layers × recording) and `track.on`. The wrapper gate becomes a precomputed combined flag per patch (`gate.events = rec.events || track.on`, and the same for bus, lifecycle and nav), so a call still does one boolean check while both are off. Inside the gate, each output is checked separately: a Timeline row only when `rec.x`, a span only when `track.on`. `ensurePatches` receives the combined flags, so turning the track on installs the same patches the Timeline would install.
  - Alternative rejected: a second set of wrappers in the new module. That would double-wrap prototypes and duplicate the instance discovery that took the Timeline several fixes to get right.
- Events: wrap the handler call with `start = now()` before and `span` after, in a `finally`, so a throwing handler still gets its entry. The label uses `deps.unparse(binding.ast)`. Properties are target, handler and component.
- Components: in `lifecycleWrapper`, the `end` callback emits the span with `componentLabel(name, hook)`, colour `primary-dark` (activate) or `primary-light` (deactivate), and properties component, hook, id and parent (the parent custom element's name). Because each span starts when the call starts and ends when the promise settles, children nest under their parents with no extra bookkeeping.
- Router: `recordPublish` keeps `navStarts: Map<id, { start, instructions, trigger }>`. `navigation-start` stores the start, and `navigation-end`/`-cancel`/`-error` emit the span and delete the entry. The label is `'/' + instructions` with any leading `/` removed first, and ` ✕` is appended on cancel or error. The map is capped at 20 entries, dropping the oldest, so a missing end message cannot leak.
- Messages: a non-router publish emits a zero-width span (`start === end`) labelled with the channel, or with `constructor.name` for class messages. Properties are the channel and the subscriber count.
- Store: `store.ts` `attach` wraps the instance's own `dispatch` (`store.dispatch = wrapped`, not the prototype). The wrapped version emits a span labelled with `action.type` (or `String(action)`), ending on return, or on settle when the result is a thenable. Properties are the store name and action type. `createStoreInspector` gets the `track` dep. Wrapping the instance keeps `@aurelia/state` untouched and works on mangled builds, because `dispatch` is public.
- Aurelia 1: `patchHistory`'s `record` emits a zero-width Router span labelled with `location.pathname` of the new URL when `track.on`. On v1, `ensurePatches` installs only the history patch, as the Timeline does.
- Late apps: `configurePerformanceTrack` stores the flag and calls `ensurePatches`. `onTreeChanged` and `au-started` already call `ensurePatches` with the current flags, so a flag set before any app exists applies when an app starts.

### D3. No values in entries
Labels use the handler expression text, the component name, the path, the action type and the channel. Properties come from the same set plus ids and counts. Payloads, the event object, message bodies and store state are never read into an entry. Sanitized values stay in the Timeline.

### D4. UI
- `preferences.ts`: `PREF_PERFORMANCE_TRACK = 'au-devtools.performanceTrack'`, default `false` (`parseBoolean`).
- `sidebar-debug-host.ts`: `configurePerformanceTrack(cfg)` → `evalHook('configurePerformanceTrack', cfg).then(orUnavailable)`.
- `devtools-shell.ts`:
  - State: `performanceTrack`, `performanceTrackError: string | null`, and `performanceTrackSupported`, from an exported pure `chromeMajorVersion(nav)`, which reads `userAgentData.brands` ("Google Chrome"/"Chromium") and then the `Chrome/NNN` token, or returns `null`, and `null` counts as supported.
  - `applySetting('performanceTrack', v)`: set `v` at once, then `await debugHost.configurePerformanceTrack({ enabled: v })`. On a `HookCallError`, revert to the previous value and set `performanceTrackError` to `Could not reach the page: ${error}`. On success, write the pref with the returned `enabled`, clear the error and announce "Aurelia performance track on/off".
  - Resend:
    - A private `trackResendPending` flag starts `true`, and `onInspectedPageNavigated` sets it to `true` again.
    - When `refreshDetectionState`, which polls, reports `detected` while the flag is pending and the setting is on, it sends `{ enabled: true }`. Success clears the flag, and a failure leaves it pending for the next poll without changing the pref or showing an error.
    - Detection can stay `detected` across a reload between polls, so the resend must not depend on a state transition.
    - With the setting off nothing is sent, because a freshly installed hook already starts off.
  - `syncSetting` accepts the new key and only restores, without sending.
- `settings-popover`: new bindables `performanceTrack`, `performanceTrackSupported`, `performanceTrackError`, `aureliaVersion` and `onClose`, plus `SettingKey` `'performanceTrack'`. Getters `performanceTrackHelp` (help text, the "Needs Chrome 128 or later." text, or help plus the v1 note) and `hasPerformanceTrackError`. The click guard calls `preventDefault()` when unsupported, and `close()` calls `onClose`, which lets the shell clear the error.
- CSS: one `.setting-help` rule in `sidebar-app.css` (`--size-code`, `--text-muted`, left padding equal to the checkbox width plus gap). The error line reuses `.notice-error`.

### D5. Tests
- Unit tests come first, against an injected `perf` spy and the fake controllers and bindings already used in `tests/hook-timeline.spec.ts`.
- The e2e checks use a page-side `PerformanceObserver` that collects `{ name, start, end, detail }` into `window.__auPerf`.
- The navigation-survival test uses the real DevTools path, because only `devtools.ts` re-installs the hook on `onNavigated`.

## Risks / Trade-offs

- **Spans before the hook loads are lost** (first activation on "Reload and record") → documented in the help/manual checklist and asserted in e2e. Fixing it needs prehook framework patching, which is the lead's call.
- **`clearMeasures(name)` also clears a page measure with the same name** → the risk is low, because our names contain `→`, `activate`/`deactivate`, paths or action types. The clear runs right after our own measure, so a page entry with the same name, created at the same moment, is the only casualty. This is accepted.
- **Chrome palette names** (`primary-dark`, `tertiary-light`, `error`) are taken from Chrome's docs and were not verified in a trace. An unknown colour falls back to Chrome's default. The manual check confirms them.
- **Router label from `instructions`** can differ from the final URL (redirects, child routes). It is a readable target, and the full instructions are in properties.
- **Store entries cover `@aurelia/state` only.** v1 store and the Redux shim are not supported in this version.
- **Overhead while on**: one `measure` + `clearMeasures` per span. The spike measured µs-level cost. There is no badge, so users may forget the setting is on, and the UX revisits this on feedback.

## Open Questions

- Should the prehook capture early activation (the reload-and-record gap)? This is deferred to the team lead and is not part of this change.
