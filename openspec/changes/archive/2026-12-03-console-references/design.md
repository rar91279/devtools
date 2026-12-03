# Design

## Context

See proposal.md for motivation and `docs/team/ux/console-references.md` for the UX decisions. The relevant code today:

- Identity: `install.ts` keeps `instanceRegistry` (`aui-N` -> WeakRef of controller) and `getControllerByInstanceId(id)`. That function returns `null` for inactive or disconnected controllers. `extractControllerInfo` stamps `instanceId` on v1 and v2 infos alike, so v1 selections have registry ids too.
- Selection: both surfaces extend `DevtoolsShell`. Every selection goes through `onElementPicked` -> `watchSelected(id)`. That method already knows when the id changes (`this.watchedId !== id`), and refreshes of the same component do not change it.
- Shortcuts: `inspector-view.onShortcut` (Alt+E/O/S, `event.code`, `window` listener) and `DevtoolsShell.onShortcut` (Alt+P/H, capture).
- Rows: `property-list` with `copyable`, `.row-action`, `copiedProperty` feedback. `flattenProperties` in `format.ts` yields `{ property, depth }` and has no path.
- Tree: `tree-view` rows carry `badges` (also used for search and `ariaLabel`) and `describedBy`. Rows have no hover state in the view-model.
- Live region: `Announcer` (`announce(text)`).
- Opt-out: `src/hook/index.ts` returns before `install()` on opted-out pages, so nothing in `install` runs.

## Goals / Non-Goals

**Goals:** one small page module that owns the slots, the globals and the logging. The UI only sends ids, paths and labels through `SidebarDebugHost`.

**Non-Goals:** pushing slot changes to the UI as stream events (pull is enough, see D4); logging rows whose data is a copy (Router, Timeline); a setting.

## Decisions

### D1. New hook modules `src/hook/page-console.ts` and `src/hook/console-refs.ts`

`page-console.ts` is the one way the hook writes to the page console. `createPageLog(target = console)` captures `target.log.bind(target)` once, when `install()` runs, so an app that wraps `console` later does not change our output. It returns `pageLog(label: string, ...values: unknown[])`, which calls the captured log with `'%c[Aurelia]%c ' + label.replace(/%/g, '%%')`, the style `'color:#c8017f;font-weight:600'`, `''`, and then the values as they are. The module owns the prefix, the style and the `%` escaping, and nothing else in the hook calls `console.log` directly. `install.ts` creates one `pageLog` and injects it into every module that logs. `property-watch-and-break` (A4) uses the same `pageLog` for its watch and break lines, so both features share one prefix and one Console filter (`[Aurelia]`).

`createConsoleRefs({ win, getController, resolveRoot, pageLog, capacity = 5 })` returns `{ select(id), slots(), log(target, path, label) }`. `install.ts` wires it and adds three hook methods. Arguments are JSON-safe, and every method returns a typed error object instead of throwing (architecture §4.1 eval rules):

| Hook method | Returns |
|---|---|
| `selectConsoleReference(componentId: string)` | `ConsoleSlots` |
| `getConsoleReferences()` | `ConsoleSlots` |
| `logToConsole(target: ConsoleLogTarget, path: ConsolePathSegment[], label: string)` | `ConsoleLogResult` |

`src/shared/types.ts` additions (optional members on `AureliaHooks`, as in architecture §4.1):

```ts
export type ConsoleSlots = Array<string | null>; // index = N of $auN; null = empty or page-owned
export type ConsolePathSegment = string | number;
export type ConsoleLogTarget =
  | { kind: 'component'; componentId: string }
  | { kind: 'context'; componentId: string }
  | { kind: 'service'; containerId: string; name: string }
  | { kind: 'store'; name: string; index?: number };
export type ConsoleLogResult = { ok: true; found: boolean } | HookCallError; // error: 'detached' | 'not-found' | message
```

The module keeps one `ids: string[]` (most recent first, deduped, capped at 5). It does not use the stream. Alternative rejected: a slots array kept in the UI and pushed to the page. Two surfaces would race, and the page is the single owner the Console actually reads.

### D2. Globals as getters, defined once and never over page names

On install, for each `N` in 0..4, if `Object.getOwnPropertyDescriptor(window, '$auN')` is absent or carries our marker (a reinstall after an extension reload), define a configurable, non-enumerable getter: `get: () => getController(ids[N])?.viewModel` (`undefined` when detached). The marker is a property on the getter function. Otherwise the page owns the slot, and `slots()` reports `null` there, so no hint is shown. `$au` is never defined. Because `index.ts` skips `install()` on opted-out pages, no globals exist there, and no extra check is needed. The registry does not depend on `$au`, so `hideProp` pages work unchanged. On v1, `controller.viewModel` is the v1 view-model.

Slots are not compacted when a component detaches: `$au2` keeps meaning "three selections ago" (UX §2.1).

### D3. Selection is recorded in `DevtoolsShell.watchSelected`

`watchSelected(id)` already runs for every selection in both surfaces, and only acts when the id changes. It calls `debugHost.selectConsoleReference(id)` when the id is new, and stores the returned slots as `consoleSlots: Record<string, number>` (componentId -> N). Re-selecting a component that is already shown does not reach the hook again, so refreshes never reorder (spec: "Refreshing the same selection does not reorder"). When the panel and the sidebar both follow the same `$0`, they record the same id, and the move to front is idempotent.

### D4. Slot freshness in the UI: pull, not push

The panel re-reads `getConsoleReferences()` after its own selection (D3 returns it), after each tree snapshot load, and when the panel becomes visible. The other surface can change slots while this one is hidden or idle, and those three points cover what a user can see. Alternative rejected: a `console-slots` stream event, which is more wiring for a hint.

### D5. Tree hint through a keyed map, not badges

`row.badges` feeds search matches and `ariaLabel`, and is rebuilt only on snapshot. Putting `$au0` there would make "au0" searchable and stale. Instead, `tree-view` gets a bindable `hints: Record<string, string>` (id -> `$auN`). The template renders `<span class="console-hint" aria-hidden="true" if.bind="hints[row.id]">== ${hints[row.id]}</span>` after the badges. It also binds `aria-description.bind="hintDescriptions[row.id]"` from a second map (id -> `Console: $auN`) that `components-tab` builds alongside `hints`. Both are plain keyed lookups, which Aurelia observes (CLAUDE.md). "Selected or hovered" is pure CSS: `.tree-node:not(.selected):not(:hover):not(:focus-visible) .console-hint { display: none }`. No hover state in the view-model, which resolves the UX's unchecked hover question. A container query on the tree pane hides `.console-hint` below 240px. The badge column is a flex row, and the hint is `flex: none; margin-left: auto`, with `.node-name` shrinking. This resolves the "room in the badge column" question. It is checked by the narrow-tree e2e.

### D6. Row paths come from `flattenProperties`

`flattenProperties` adds `path: ConsolePathSegment[]` to each row (parent path + the property's name; numeric for array children, read from the parent's `type === 'array'`). `property-list` gets `@bindable loggable = false` and `@bindable logTarget: ConsoleLogTarget | null` (null -> derived from `owner.instanceId` as `component`). It also gets `@bindable logLabel: string` (prefix, for example `<counter>` or `Services › AuthService`). The label is built UI-side as `prefix + formatPath(path)` (`.key`, `[i]`), so the hook passes it to `pageLog` unchanged, and `pageLog` escapes `%` -> `%%` (D1).

The hosts set `loggable`:
- `inspector-view`: Bindables and Properties (`component`), Repeat context (`context`), each custom attribute (`component` with `attr.instanceId`).
- `services-tab` State: `service`.
- `store-tab` state: `store` with `index` only when a past record is shown.

Computed rows are not a `property-list`. Each `computed-row` gets the same `.row-action` button logging path `[name]` on the `component` target, which runs the getter in the page.

### D7. Root resolution and path walking in the page

`resolveRoot(target)`:
- `component`: `getController(id)?.viewModel`.
- `context`: the component's scope `overrideContext`. This reuses the scope lookup in `extractOverrideContext`, factored into a small `overrideContextOf(controller)` that both call.
- `service`: `resolverInstance(resolver)` of `findRegistration`. When it is not instantiated, the result is `not-found`.
- `store`: the current `getState()`, or the kept record's state for a past `index`.

A missing component returns `{ error: 'detached' }` and logs nothing. Otherwise the path is walked: a `Map` step uses `.get(key)`, a `Set` step takes the iteration index, and anything else uses `obj[key]`. Each step runs in `try`. If a step is missing, the walk logs `undefined` and returns `{ ok: true, found: false }`. The log call is `pageLog(label, value)` (D1), which the page receives as `console.log('%c[Aurelia]%c ' + escapedLabel, 'color:#c8017f;font-weight:600', '', value)` on the console captured at install. The hex value is a page console style, not extension CSS, so the token rule does not apply.

### D8. Alt+L

- `property-list` adds a `window` keydown listener. It acts only when `document.activeElement` is one of its own `.property-row` elements, and it then logs that row and calls `preventDefault()`.
- `inspector-view.onShortcut` gains `KeyL`. It skips when `event.defaultPrevented`, when the active element is inside `.property-row`, or when it is an `input`, `textarea` or `[contenteditable]`. Otherwise it logs the component.
- Both use the existing guard: `altKey` and no Ctrl, Meta or Shift. Both skip editable targets, so Option+L still types `¬`.
- Visibility guard. Today `onShortcut` is a `window` listener that checks only `this.component`, and the Components tab stays attached under `hidden.bind` (`panel-app.html`). Without a guard, Alt+L in the visible Services or Store tab with focus off a row would log the hidden Components selection. `onShortcut` therefore returns first when `this.host.closest('[hidden]')` is non-null, for every key (Alt+E/O/S/L). This is the same guard as `router-route-details` D8, and it is one mechanism, not two: whichever change lands first adds it to `onShortcut` with its tests, and the other only adds its own cases. The sidebar has no tabs, so it is unaffected. `property-list`'s focused-row path needs no guard, because a focused row is always in the visible tab.
- The Services and Store tabs act only through the focused-row path. With focus elsewhere in those tabs, Alt+L does nothing.

### D9. Feedback and errors

The row and header use the existing `copied`-style confirmed state for 1.5 s. A shared `confirmed` class aliases `.row-action.copied` in `sidebar-app.css`. The `Announcer` says "Logged <name> to console", or "<name> no longer exists" when `found: false`. `error: 'detached'` reuses the inspector header `notice-error` text "Component is no longer attached. Select it again." Other errors reuse the existing not-connected `state-notice`.

The header button sits next to Copy-as-JSON. In `compact` (200px) it renders in the `⋯` menu like the other header actions.

### D10. SidebarDebugHost

Three wrappers go through `evalHook(name, ...args)`, so arguments are `JSON.stringify`-embedded and no page strings are evaluated (architecture §4.1). This keeps `chrome.*` in `sidebar-debug-host.ts` only.

## Risks / Trade-offs

- [Two surfaces with follow off can disagree on what is "selected"] → Slots are "last selected anywhere" by definition (UX §2.1). The header line shows the component's actual slot from the map, not a hard-coded `$au0`.
- [The hint is stale when the other surface selects while this one is visible] → D4 refresh points. Worst case, a hint lags until the next tree load. The globals themselves are always right.
- [A getter on `window` keeps no strong reference] → It resolves through the WeakRef registry, so selected components can still be collected.
- [A page that defines `$auN` after our install] → Our getter is configurable, so the page's assignment fails silently in sloppy mode unless the page uses `defineProperty`. This is accepted: the risk is negligible for a `$au`-prefixed name, and the UX rule covers pages that owned the name before install.
- [Alt+L clash with Chrome] → It is not in Chrome's or DevTools' documented shortcuts. It is listed as a manual check in real Chrome (tasks 7.x).
- [`find(registration)` cost per log] → One container walk per click. That is fine.
