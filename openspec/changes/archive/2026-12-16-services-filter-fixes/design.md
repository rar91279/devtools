## Context

Code read on HEAD `7ff29e79`:

- `ServicesTab.showRegistration(lookup, key)` walks from the lookup's container up through `listRegistrations` until a row named `key` is found, selects that container, turns the row's category chip on, clears a text filter that hides it, selects and focuses the row. Rows of origin `resource` are never visible (`matches()`), so for them it would select nothing.
- `ResourcesTab.showInServices()` calls `shell.showContainerLookup({ containerId, own: true })` for root containers and `shell.showContainer(componentId)` otherwise; the resource's DI key is not passed.
- `headerSummary` counts `registrations.length - shown` as "hidden by the filters", resource rows included.
- `countFor(container)` uses the live matcher only for the selected container; other rows sum `ownCount[origin]` of the turned-on categories.
- `listContainers` already describes every container's registrations to count them (`countOf(described)`), so the names are in hand at no extra page work.
- The empty block (`.empty` with Clear filter and Show framework services) comes after the column header and the listbox in `services-tab.html`.

## Decisions

**D1 Measure first (task 1).** On a spare port, v2 fixture (and v1 for the payload): (a) the `listRegistrations` row for `local-tag` in `service-scope`: its `name`, `origin`, and whether it equals the key the Resources row holds (`r.key`, or what `getResourceSource` resolves); (b) of the "12 hidden by the filters", how many are `resource` and how many `framework`; (c) the `listContainers` result size in bytes now and with names per origin, on both fixtures. Record in Results. If (c) grows the result by more than 20 KB on either fixture, D3 falls back to fetching names only while the text filter is non-empty (one `listContainerNames()` call per filter change) and the change records why.

**D2 Resources go through showRegistration (E).** `PanelApp` gets `showRegistrationLookup(lookup, key)` (the body of `showRegistration` after the lookup, so the inspector path calls it too); `ResourcesTab.showInServices()` calls it with `{ containerId, own: true }` and the registration name from D1 (a). In `ServicesTab`, `pinnedName: string | null`: `showRegistration` sets it when the found row's origin has no chip (`resource`); `matches()` accepts `r.name === pinnedName` before the origin and text checks; `selectContainer` and leaving the tab clear it. A note line `<name> is a resource; shown because you came from Resources.` renders under the header while the pin holds. Listed origins keep today's behaviour (chip on, text cleared). Rejected: a Resources category chip in Services (more UI and a second home for resources); a "Show container" rename that leaves the user's wish unmet.

**D3 Hidden count without resources (E).** `headerSummary` hides only rows a filter can show: `hidden = registrations.filter((r) => r.origin !== 'resource').length - shown` (a pinned resource is counted as shown, so it is excluded from both sides consistently).

**D4 Names instead of counts (I).** `ServiceContainerInfo.ownCount: Record<ServiceOrigin, number>` becomes `ownNames: Record<ServiceOrigin, string[]>` (the row names `listRegistrations` would give, in the same order; `resource` kept for the pin's container count rule). `countFor` becomes one expression over every container: the turned-on origins' names that pass `matcher.test`; the `shortcut:` comment goes. The tree recomputes on the debounced filter change it already reacts to. No extra eval.

**D5 Empty message under the header (I).** Move the `.empty` block in `services-tab.html` to directly after `.services-header` (and the registrations error notice), before the column header row, which already hides with no visible rows. CSS unchanged unless the move shows a gap (check at 200 px and wide).

## Risks

- `ownNames` holds every registration name of every container in the panel's memory while the tab lives; D1 (c) bounds it. The hook keeps nothing new.
- Pinning bypasses the filters for one row; a later text edit keeps the pinned row visible until the container changes, which the note line explains.

## Results

Measured on the production v2 fixture (port 4174) and the v1 fixture (port 4175) with the hook injected.

- **(a)** The `local-tag` row in `service-scope` (`aui-1`) is named `au:resource:custom-element:local-tag`, origin `resource`. The Resources row holds `key: element:local-tag@aui-1`, which is not a registration name. So Resources builds the name itself: `au:resource:<custom-element|custom-attribute|value-converter|binding-behavior>:<name>`. On v1 a resource row has no `containerId`, so there is no Show in Services there and E is Aurelia 2 only.
- **(b)** `service-scope` owns 1 app, 12 framework and 2 resource rows (`local-tag` and its own `service-scope` key). The 12 hidden were all framework. **This contradicts the design's reading:** the panel already drops resource rows when it loads them (`listed()`), so the header never counted them. D3 needed no code change; the unit test "Resource rows not hidden" passed before the change and now guards it together with the pinned row.
- **(c)** `listContainers` JSON: v2 411 bytes now, 5,085 bytes with names for all three origins, 1,743 bytes with app and framework names only; v1 542, 1,898 and 1,512 bytes. All far under 20 KB, so D4 stands without the fallback. **One change to D4:** `ownNames` carries only `app` and `framework`. The root's 115 resource names were two thirds of the v2 payload, and no count uses them, because the pinned row is not counted in the tree.
- The `service-registry-inspection` spec described `ownCount`; the change now carries a delta for it.
