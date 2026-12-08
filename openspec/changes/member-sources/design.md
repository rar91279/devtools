# Design

## Context

HEAD `b44a013` (names binding, lines not).

- `reactivity.ts` `memberSource(controller, member)` returns the original of a method or getter (`descriptor.value` or `descriptor.get`), or `{ error }`; `install.ts` exposes it as `getMemberSource`; `sidebar-debug-host.ts` `openMemberSource`; only the Reactivity "reacts" links use it (`inspector-view.ts`).
- Computed rows (`inspector-view.html`, `filtered.computed.rows`, from `extractComputedProperties` in `component-extras.ts`) carry `name`, `hasGetter`, `hasSetter` and have only Log to console. Round 25 item 7 matches them by name only in the property filter.
- `definition.ts` returns `watches` as a count; `definition.watches` entries carry `expression` and `callback` (a member key or a function); `reactivity.ts` already reads them.
- Lifecycle hook rows use `openHookInSources` and `openHookInEditor` (`editor.open({ kind: 'lifecycle', … })`); `editor-open.ts` `EditorTarget` and `sidebar-debug-host.ts` `locateForEditor` map a target kind to a hook method.
- Template snapshot bindings carry the target and the expression text; listener bindings have the event name as target.

## Decisions

**D1 Computed rows.** Each row shows Open in Sources and Open in editor at the right end in the shared `open-actions` class, as the Lifecycle hooks rows. Sources calls `openMemberSource(id, name)`; editor `editor.open({ kind: 'member', id, member: name })`, which `locateForEditor` maps to `getMemberSource`. `memberSource` falls back to `descriptor.set` when there is no getter or method, so a setter-only row opens its setter. Errors use the Lifecycle hooks' message place and wording ("Could not open <name> in Sources: …").

**D2 Watches list.** `DefinitionInfo.watches` becomes `{ expression: string; callback: string | null }[] | null` (Aurelia 2; `expression` is the watch's string expression or "function"; `callback` the member name when the callback is a key, else the function's name or null). The Definition row Watches shows the count as today and, when the count is above 0, a disclosure that lists one line per watch: the expression and, for the callback, Open in Sources / Open in editor. A member-name callback uses `openMemberSource`; a function callback uses a new hook method `getWatchSource(componentId, index)` (`watchSource` in `reactivity.ts`: `originalOf(definition.watches[index].callback)` when it is a function, the member source when it is a key, `{ error: 'Watch not found' }` for an unknown index), editor target `{ kind: 'watch', id, index }`.

**D3 Event bindings.** The template snapshot gives a listener binding a `member` field when its expression is a call whose callee is a plain access of a view-model member (Aurelia 2 `CallScope` with `ancestor` 0, Aurelia 1 `CallScope` at the scope top) and the view-model has that function; else none. The Template row shows Open in Sources / Open in editor only with `member`.

**D4 Filter e2e.** The property filter keeps the Computed row `doubled` by its name and hides it for a value text (round 25 QA open point; behaviour unchanged, test only).

## ASK USER (recorded default)

- Definition › Watches becomes a list with Open in Sources per callback (Aurelia 2), instead of only a count. Default: yes (user, 2026-12-08).

## Measurement

Not a recording path: pulls on click only; the watch list adds one array of strings to the Definition read.

## As built

- D2: `WatchInfo` also carries `callbackIsMember`, because a method decorated with `@watch` stores the function itself as its callback, whose name matches a member; the panel needs to know which hook call to make. The fixture's `logValue` is such a function callback and opens through `getWatchSource`.
- D1: once Aurelia 2 observes a getter, `ComputedObserver` defines an instance accessor that calls the observer, so `memberSource` found that accessor first and Sources opened `@aurelia/runtime`. `memberSource` now reads the observer's `$get` (or `$set`). This also fixes the Reactivity "get doubled" link, which used the same lookup.
- Buttons: the row icons of the Lifecycle hooks rows, inside `open-actions`. The Watches count becomes a disclosure button only when there is at least one watch; a failure shows in the section that holds the button.
- Task 3.1 "three times": the new e2e passed with `--repeat-each=3` on both fixtures.

## Risks

- Changing `DefinitionInfo.watches` from a number to a list touches the Definition row and its tests; the count shown stays the same.
