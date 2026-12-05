# Design

## Context

- `createUpdateHighlighter` (`src/hook/updates.ts`): the patched `updateTarget` calls `onUpdate(binding)` only while enabled; it finds the owning component through `owners.ownerOf`/`componentOf`, counts per instance id and emits `update-counts` once per frame. `drop(ids)`, `clear()` and `disable()` reset counts.
- `unparseExpression(ast)` exists in `install.ts` and is used by the Template section and the reactivity graph.
- Bindings: property and attribute bindings carry `target` and `targetProperty`; content and interpolation part bindings write to a `Text` node (content) or an element property; a child component's bindable is a property binding whose `target` is that component's view-model.
- The inspector refreshes sections on selection and on `property-changed` and `update-counts` events.

## Decisions

**D1 Ring per component.** `onUpdate` pushes `{ t: now(), binding }` to `recent.get(id)` (created on first use), dropping the oldest when the length passes `RECENT_MAX = 20`. `drop(ids)`, `clear()` and `disable()` delete the same ids as the counts. Nothing is kept while the setting is off. The binding is held strongly; the list is bounded by 20 × counted components and cleared with them.

**D2 Text on demand.** `getRecentUpdates(componentId)` maps the ring newest first to `RecentUpdate { t, target, expression }`:
- `target`: `Text` node -> `text`; a view-model with a controller (`$controller`) -> `<definition name>.<targetProperty>`; an `Element` -> `<lowercase tag>.<targetProperty ?? targetAttribute ?? 'attribute'>`; else `<targetProperty ?? '?'>`.
- `expression`: `unparseExpression(binding.ast)`, cut to 120 characters with `…`; an interpolation part uses its own part expression. Errors give `?`.
- `t`: `performance.timeOrigin + performance.now()` at record time (the Timeline clock).
No values are read.

**D3 Inspector section.** Section "Recent updates" (`data-section="updates"`) after "Bindables and properties", collapsed by default, Aurelia 2 only in content. Rows: `<time class="mono">HH:MM:SS.mmm</time> <span>target</span> ← <code>expression</code>`, a `role="list"`. States: setting off -> "Turn on Flash components on update to record why this component updates." + `text-btn` "Turn on" (calls the shell's `onSettingChange('updateHighlight', true)`); no entries -> "No updates yet. They appear here when a binding of this component writes to the page."; Aurelia 1 -> "Recent updates needs Aurelia 2. Property changes show in the Timeline." + "Show in Timeline" (panel: switch tab; pane: `openPanel(undefined, 'timeline')`). Reload of the list: when expanded, on selection and on an `update-counts` event that contains the selected id, throttled to one eval per 250 ms.

**D4 Badge title.** A title per hovered row would need an eval per hover, so the hook adds `last?: { target, expression }` per id to the `update-counts` payload, built from the newest ring entry for the ids of that frame only. `components-tab` keeps the latest `last` per id with the counts. `countBadge` title: "Updated <n> times. Last: <target> ← <expression>", or "Updated <n> times." when absent.

## Contracts (architecture §4)

- `RecentUpdate { t: number; target: string; expression: string }`.
- `UpdateCountsPayload` gains `last?: Record<string, { target: string; expression: string }>`.
- Hook method `getRecentUpdates(componentId: string): RecentUpdate[] | HookCallError` (`{ error: 'gone' }` for an unknown id, `{ error: 'unsupported' }` on Aurelia 1).

## Aurelia 1 vs 2

Aurelia 2 only (the update highlighter returns `unsupported` on v1). The v1 inspector shows the "needs Aurelia 2" text with "Show in Timeline".

## Performance

One array push per update while on (plus a shift past 20). `last` adds one unparse per changed component per frame (only for the frame's changed ids). Budget: the existing update-highlighting e2e timing on the many-items fixture stays within 10 %.

## Risks

- A binding stays reachable after its view is gone until the component's counts are dropped: bounded by 20 per component; `drop` runs on `tree-changed` removals.
- Unparse of an unusual AST throws: caught, `?`.

## Out of scope

Values, activations, per-binding counts, the Elements pane's tree.
