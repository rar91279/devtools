# Design

## Context

See proposal.md for motivation. Specs: `specs/message-bus-inspection`, `specs/messaging-tab`, plus deltas for `devtools-panel` and `timeline-tab-ui`.

Facts from the spike (`docs/team/aurelia-capabilities.md` §14) that shape the approach:
- `eventLookup`, `messageHandlers` (`Handler { type, cb }`), `signals` and `dispatchSignal` are public and unmangled; the classes are renamed (`Lm`/`Tv`), so instances are found only through `getByName(container, 'IEventAggregator' | 'ISignaler')` (`src/hook/di.ts`).
- `ISignaler` is JIT-registered on the root container by the first signal-aware binding; before that `getByName` returns `undefined`.
- Every `au:router:*` subscriber is `IRouterEvents`' wrapper closure; `subscribeOnce` entries are Aurelia's wrapper. Neither can be attributed to user code.
- Signal subscribers are `ContentBinding`s, `InterpolationPartBinding`s (public `owner`) or plain `{ handleChange }` flush objects. `createBindingOwners().ownerOf(b.owner ?? b, rootCtor)` resolves the owner in both builds.
- `dispatchSignal` updates the DOM one task later.

Existing pieces this change plugs into: `src/hook/apps.ts` (`getAppRecords`), `binding-owners.ts`, `console-refs.ts` (`logToConsole`), `unparseExpression` in `install.ts`, `SidebarDebugHost.evalHook` and the `inspect()` eval shape of `openRouteSource`, `DevtoolsShell.onNavigationEvents` (Router tab), `PANEL_TABS`, `tree-view` (Alt+Enter = open, badges with `word`, `filter`, `busy`), `split-pane`, `state-notice`, the Services tab's chip/filter markup and per-app grouping.

## Goals / Non-Goals

**Goals:**
- One new hook module, one new tab, no new shared component, no new token, no new dependency.
- Counts-only snapshot; listener rows only for one selected name (large apps stay cheap).
- All classification (framework, opaque, kind, label) done in the hook, so the UI stays a renderer.

**Non-Goals:**
- `tree-view` virtualisation. It does not exist today; listener lists load one name at a time, which keeps typical lists small. `shortcut: no virtualisation; add it to tree-view when a real app shows >500 listeners on one signal`.
- Child-container event aggregators, Aurelia 1, live push, publishing messages.

## Decisions

### D1 Hook module `src/hook/messaging.ts`
Pure functions over injected deps (`getByName`, `ownerOf`, `componentOf`, `unparse`), unit-testable with mangled-shaped fakes, wired in `install.ts` like `reactivity.ts`. Alternative (inline in `install.ts`) rejected: `install.ts` is already the largest file and the project rule is sibling modules.

### D2 Contracts (architecture.md §4 additions to `src/shared/types.ts`)
```ts
// message-bus-tab
export interface MessagingName { name: string; count: number }
export interface MessagingChannel extends MessagingName { framework: boolean; opaque: boolean }
export type MessagingPart<T> = T[] | null | 'unavailable' | HookCallError;   // null: instance absent
export interface MessagingApp {
  appIndex: number;
  version: 1 | 2;
  channels: MessagingPart<MessagingChannel>;   // null when no IEventAggregator
  types: MessagingPart<MessagingName>;
  signals: MessagingPart<MessagingName>;       // null when no ISignaler yet
}
export interface MessagingSnapshot { apps: MessagingApp[] }
export type MessagingGroup = 'channel' | 'type' | 'signal';
export interface MessagingListener {
  label: string;                               // fn name, 'anonymous', expression, or 'debounce/throttle flush'
  bound?: true;
  kind?: 'text' | 'interp' | 'vc' | 'flush';   // signals only
  ownerId?: string; ownerName?: string;        // signals only, aui-N
}
export interface MessagingListeners { opaque: boolean; rows: MessagingListener[] }
export type DispatchSignalResult = { ok: true } | HookCallError;
// ConsoleLogTarget gains: | { kind: 'listener'; appIndex: number; group: MessagingGroup; name: string; index: number }
```
§4.1 hook methods (pull):
- `getMessagingSnapshot(): MessagingSnapshot | HookCallError`
- `getMessagingListeners(appIndex, group, name): MessagingListeners | HookCallError` (`{ error: 'gone' }` for a vanished name; `{ error: 'unsupported' }` for v1)
- `dispatchSignal(appIndex, name): DispatchSignalResult`
- page-only (inside `inspect()`): `getMessagingSource(appIndex, group, name, index): Function | HookCallError`, `false`/error for opaque channels and signals
- debug host: `openMessagingSource(appIndex, group, name, index): Promise<SourceNavResult>` (same eval shape as `openRouteSource`); logging reuses `logToConsole({ kind: 'listener', ... }, [], label)`.

Rows are addressed by `(appIndex, group, name, index)`; the index is the position in the list the UI last loaded. Alternative (registry ids like `aui-N` for functions) rejected: subscribers are short-lived functions, and a stale index is caught by the `found: false` / `gone` paths.

### D3 Classification in the hook
Framework = name starts with `au:` or `i18n:`; opaque = starts with `au:router:`. Signal kind: `ast.$kind === 'ValueConverter'` → `vc`; has public `owner` with `partBindings` → `interp`; has `ast` → `text`; no `ast` → `flush`. Labels: `fn.name` with leading `bound ` → `bound: true`, empty → `anonymous`; types use `type.name` as is. Owner: `ownerOf(b.owner ?? b, rootCtor)` then `componentOf`, both from `binding-owners.ts` (index the tree first, as update-highlighting does).

### D4 Each part guarded separately
Each of channels/types/signals is read in its own `try`: missing field → `'unavailable'`, throw → `{ error }`. A failure in one never hides the others (spec "Guarded reads").

### D5 UI: `src/panel/tabs/messaging-tab.{ts,html,css}`
Registered in `src/panel/main.ts` and `PANEL_TABS` (`id: 'messaging'`, last). It takes the same `shell` binding as Router/Services; the shell gains `getMessagingSnapshot`, `getMessagingListeners`, `openMessagingSource`, `dispatchSignal` passthroughs to `SidebarDebugHost`. Tree items are built in a `treeItems` getter from the snapshot plus the previous counts map (growth badge) and the chip flag. Ids: groups `<app>:channels|types|framework|signals`, names `<app>:<group>:<name>`, listener rows `<name>:<index>`. Getters for every template expression (`selectedTitle`, `selectedSummary`, `listLabel`, `canOpenSource`, `canSelectComponent`, `canDispatch`, `actionReason`, `isOpaque`, `emptyMessages`).

### D6 Freshness
Pull on first show (`PANEL_VISIBILITY_EVENT`, as Services and Router), Refresh, `shell.onPageNavigated`, and `shell.onNavigationEvents` filtered to `navigation-end` while visible, debounced 250 ms (leading timer from the first event). Alternative (new hook push kind) rejected: the router already pushes `navigation` events, and the analysis decided snapshot, not live.

### D7 Keyboard
One `window` keydown listener added in `attached`, removed in `detaching`, returning early when the tab element is hidden; `event.code` for letters; `preventDefault` only when the action runs. Same pattern as the Router tab.

### D8 Timeline link
The BUS row detail gets a link that calls the panel app's tab switch and a new `messagingTab.showChannel(name)` (filter + select + focus). The panel app already owns tab switching; the Timeline gets a callback through the shell, not a direct reference to the Messaging view-model.

### D9 Fixture
`e2e/fixtures/aurelia-app`: a routed page that subscribes to `counter:changed` in `attached` and disposes in `detaching`; a `CounterChanged` class subscription and one `subscribeOnce` in `App`; a routed component with `${tick() & signal:'refresh'}`, an attribute interpolation with `& signal:'refresh'` and `${msg | probeLocale}` with a converter declaring `signals: ['locale']`, registered as a normal resource. `build:prod` and port 4174 already exist.

### D10 Test map
| Level | Covers |
|---|---|
| bun unit, hook (`tests/hook-messaging.spec.ts`) | snapshot, classification, labels, kinds, guarded parts, v1, dispatch, source target, log target, all with mangled-shaped fakes |
| bun unit, debug host | eval strings embed args with `JSON.stringify` and wrap in `try` |
| bun unit, UI (`createFixture`) | every `messaging-tab` scenario marked (unit), timeline link visibility |
| Playwright hook e2e (port 4174, `page.evaluate`) | production snapshot, disposed-after-repeated-round-trip, router channels opaque, signal owners |
| Playwright panel e2e (`panel-bridge`) | layout, chip, filter, Dispatch updates the page (polled), keyboard path to owner, Alt+C from the tab bar, narrow 380px, "needs DevTools" message |
| Playwright real DevTools over CDP (`devtools-cdp` helpers, new `e2e/tests/messaging-devtools.spec.ts`) | Open in Sources lands in Sources; Timeline "Show listeners" opens Messaging filtered; navigation-end refresh through the real content-script path |
| Manual (real Chrome) | muted-row contrast in both themes; arrow subscriber lands on the arrow in Sources |

## Risks / Trade-offs

- [`eventLookup`/`messageHandlers` are `@internal`] → per-part guard shows "Not available in this Aurelia version."; hook e2e on the production build catches a rename.
- [Index-addressed rows go stale between list load and action] → hook returns `found: false`/`gone`; UI announces and reloads the list.
- [Growth badge read as "leak"] → neutral colour, explicit title, spec and user guide say first-visit growth is normal.
- [No virtualisation] → on-demand lists; recorded `shortcut:` in the tab.
- [Router navigation-end burst on startup] → 250 ms coalescing, only while visible.

## Migration Plan

Additive. New tab appended last; no stored state migrates. Rollback: remove the tab entry from `PANEL_TABS`.

## Open Questions

- PO may flip the framework chip default to off or drop the growth badge; both are one-line changes and do not alter the task list.
