# UX spec: Services tab (`services-tab`)

Owner: UI/UX. Status: input for the `services-tab` OpenSpec change (roadmap #7). Binding together with `../design-constraints.md` (DC), `../architecture.md` (ARCH) and `aurelia-panel-shell.md` (SHELL). Where this file is silent, DC wins.
Vue equivalent: none built in. Closest reference: Angular DevTools' injector tree.
Scope: Aurelia panel only (DC §2: global features never appear in the Elements sidebar). The per-component "Dependencies (DI)" section in `<inspector-view>` keeps its place but switches to the same hook helper (roadmap acceptance 1); its layout does not change beyond §3.6.

---

## 1. Acceptance -> UX decision map

| # | Acceptance (roadmap §7) | Where specified |
|---|---|---|
| A1 | `listRegistrations(containerId)` shared with the inspector "available services" section; works on the prod fixture | §3.6, §7 |
| A2 | Services tab in the panel `role=tablist`; container tree (root, then containers of components that own registrations, labelled with the component name); rows with name, lifetime, origin badge | §2, §3.1, §3.2 |
| A3 | App singleton: "not instantiated" before first use, "instantiated" after | §2.2 row anatomy, §3.4 |
| A4 | Filter chips App (on) / Framework (off) / Resources (off) + text filter; four fixture app registrations visible by default, no `@aurelia/*` interface | §3.3 |
| A5 | Instantiated row -> state in the shared `<property-list>` (expand + edit). Not instantiated -> "Not instantiated yet", no "Instantiate" button | §3.4 |
| A6 | Components "Show container" selects that container in Services | §3.5 |
| A7 | v1 apps: "Not supported in this version" | §4.5 |

---

## 2. Anatomy

The tab uses the shared shell: `<split-pane>` (SHELL §2), start = container tree over registration list, end = registration detail. Three zones are needed but the shell has two panes, so the start pane is itself split vertically by a second `<split-pane>` (same element, `storage-key="services-start"`, horizontal orientation, default 35% / 65%). No new layout component.

### 2.1 Wide (pane >= 720px)

```
+------------------------------------------------------------------------------------------+
|[Au] Components  Timeline  Router  Services  Store                 v2.1.0  [pick][hl][⚙] | tab bar 26px
|                                   ========                                               |
+---------------------------------------+-+------------------------------------------------+
| [App ✓] [Framework] [Resources]  [⟳]  | | AuthService                        [singleton] | A chips | E detail toolbar
| [ Filter services...               ]  | |   app · instantiated · root container          |   B text filter
+---------------------------------------+ +------------------------------------------------+
| v Root container               14     |:| v Registration                                 |
|     v user-list                 2     |:|     key        AuthService (class)             |
|         user-card               1     |:|     lifetime   singleton                       |
|                                       |:|     origin     app                             |
+============ splitter =================+:|     container  root                            |
| Root container · 4 of 61              |:| v State                                      3 |
| AuthService      singleton   app  ●   |:|     user       {id: 4, name: "Ana"}            |
| ApiClient        transient   app      |:|     token      "eyJhbGciOi…"                   |
| AppConfig        instance    app  ●   |:|     loggedIn   true                            |
| Clock            singleton   app  ○   |:|                                                |
|                                       |:|                                                |
+---------------------------------------+-+------------------------------------------------+
  C: container tree (tree-view)             F: registration detail (inspector .section markup
  D: registration list (role=listbox)          + <property-list>)
```

| Zone | Content | Reuse |
|---|---|---|
| A Filter chips | App / Framework / Resources toggle buttons + Refresh `[⟳]` | Toolbar button CSS with `aria-pressed` (same as `hl`) |
| B Text filter | Matches registration names, 150 ms debounce | Panel search input styles (`controller-component-tree`) |
| C Container tree | Root container, then one node per component that owns registrations, nested by component ancestry. Right column: count of rows **matching the current filters** | `tree-view` (shared) |
| D Registration list | Rows for the selected container only (not inherited ones; see §3.2). Header line: container label, "N of M" (filtered of total) | Row CSS shared with Timeline/History rows |
| E Detail toolbar | Registration name, lifetime chip, one muted summary line (origin, state, container) | Pane toolbar like the inspector header |
| F Detail | Sections Registration (read-only) and State (only when instantiated) | `.section` markup + `<property-list>` |

### 2.2 Row anatomy

Container tree row:
```
| v user-list ................................ 2 |
  ^ name: root row "Root container"; component rows: definition.name (--font-code, --syntax-tag)
                                                ^ filtered count, --text-muted, --size-code
```

Registration row (`--row` 20px, `--font-code`):
```
| AuthService ........... singleton   app   ● |
  ^ name: key friendlyName / class name / string key; ellipsis, full key in title
                          ^ lifetime, --text-muted, fixed 9ch column
                                      ^ origin badge: text "app" | "fw" | "res", --text-muted, 1px --divider-soft border, --radius
                                            ^ state marker, singleton only:
                                              ● filled (--accent) = instantiated, ○ hollow (--text-muted) = not instantiated
                                              text in aria-label and title; colour/shape never the only signal
```

Lifetime column values, exactly as the roadmap lists them: `singleton`, `transient`, `instance`, `callback`, `alias`, `array`. Unknown strategy integer -> `unknown` (not hidden). Origin badge for Resources rows reads `res`; Framework reads `fw` (full word in `title` and `aria-label`).

State marker rules (A3):

| Lifetime | Marker | Detail State section |
|---|---|---|
| singleton, not resolved yet | ○ "not instantiated" | "Not instantiated yet" `.empty.small` |
| singleton, resolved (strategy 0 + cached factory, roadmap feasibility note) | ● "instantiated" | `<property-list>` of the instance |
| instance | none (always has a value) | `<property-list>` of the instance |
| transient | none | "A new instance is created on every resolve." `.empty.small` |
| callback | none | "Value comes from a factory callback." `.empty.small` |
| alias | none | Registration section shows `aliasOf: <key name>`; no State section |
| array | none | Registration section shows `count: N`; no State section |

The marker appears only where it carries information (singleton). Showing ○ on transients would read as "broken".

---

## 3. Interactions

### 3.1 Container tree
- Data: one entry per container the hook can identify: the app root container, plus `controller.container` of each component whose own container holds at least one registration (A2). Containers with zero own registrations are not listed; their children attach to the nearest listed ancestor.
- Root label "Root container". Component containers use the owning component name (`definition.name`), with `aui-N` in `title`. Multiple apps: one root per app, labelled "Root container (app 2)" from the second app on.
- Expanded by default to depth 2. Selection defaults to the root container.
- Selection key is the container id from the hook (`root:<appIndex>` or the owning `componentId`, see §7). Kept across refreshes; if the container disappears (component detached), selection falls back to the nearest listed ancestor and the live region says "Container removed, showing <parent>".
- Hover/focus on a component container row highlights the owning component on the page (shared `highlight-source` attribute, `overlay-highlight-and-reveal`). Root row highlights nothing.
- Count column reflects the active filters, so "0" containers stay visible (dimmed text `--text-muted` is not used for the name; only the count reads 0) and the user can see the filter, not the container, is empty.

### 3.2 Registration list
- Shows the selected container's **own** registrations, sorted: app first, then framework, then resources; inside each group by name (locale compare, case-insensitive). Stable order across refreshes.
- Inherited registrations are not merged in. Reason: a child container sees the whole root, so merging would repeat 60+ framework rows under every component. The header line says "Own registrations of user-list · 2 of 2".
- `role=listbox` with `role=option` rows, `aria-selected`, roving tabindex (single tab stop). Not a grid: columns are presentation only.
- Selecting a row loads the detail. Selection key is container id + key name; kept across refresh, cleared (detail shows Empty) if the key is gone.

### 3.3 Filters (A4)
- Chips are `<button aria-pressed>`; defaults App on, Framework off, Resources off. Classification comes from the hook (`origin: 'app' | 'framework' | 'resource'`); the UI never classifies.
- Chips combine with OR between categories and AND with the text filter.
- All three chips off: list shows `.empty` "All categories are filtered out. Turn on App, Framework or Resources." (not a blank list).
- Text filter: substring, case-insensitive, on the display name and on the string key; matched text marked with `<mark>` (same as the component tree search, `--bg-selected`). Escape clears, second Escape blurs to the list.
- Filter changes update counts in the tree and the "N of M" header; announced once after debounce in the live region: "4 services match".
- Persisted: chip state in `au-devtools.services.filters` (JSON, try/catch, defaults on parse error, same helper as SHELL §10). Text filter is not persisted.
- Ctrl/Cmd+F focuses the text filter when focus is in the Services tab.

### 3.4 Detail (A3, A5)
- **Registration** section (always): `key` (display name + key kind: `interface` / `class` / `string`), `lifetime`, `origin`, `container` (label), plus `aliasOf` or `count` for alias/array. `<property-list editable.bind="false">`.
- **State** section: only for instantiated singletons and instance registrations. `<property-list>` is the same element as the Components inspector, with expand and edit (A5). Edits go through the hook the same way as component properties (`setValue` path, ARCH §4.1, arguments via `JSON.stringify`). An edit error shows inline under the value, as in the Components inspector.
- Not instantiated singleton: State section is replaced by `.empty.small` "Not instantiated yet. It is created the first time something resolves it." There is **no** Instantiate/Resolve button (resolving has side effects, roadmap out-of-scope).
- Live: after a singleton turns instantiated (detected on the next pull, §3.7), the marker flips ○ -> ● and an open detail swaps the empty line for the State section in place; live region "AuthService instantiated". No flash animation.
- Copy: `property-list` copy actions as today.
- Out of scope, not shown as disabled UI either: "used by", editing registrations, resolving on demand.

### 3.5 "Show container" from Components (A6)
- Component inspector header gets an action `Show container` (text button in the header actions group; folds into the `⋯` menu below 400px with the others). Visible for every custom element; for a component without own registrations it selects the nearest listed ancestor container and the live region says "user-card has no own registrations, showing user-list".
- Action: switch the panel tab to Services (`tab-bar` API), select the container, move focus to that tree row. Filters are not reset; if the current filters hide every row of that container, the list's empty line explains it (§3.3).
- In the Elements sidebar the action is the existing "Open in Aurelia panel" link only (no Services there).

### 3.6 Inspector "Dependencies (DI)" section (A1)
- Data now comes from `listRegistrations` for the component's own container (same helper, no second walk). Rows reuse the Registration row anatomy (§2.2) at sidebar width: name + lifetime; origin badge and state marker stay, filter chips do not (the section shows app + framework own registrations, which is what it shows today).
- Section footer link "Open in Services" = §3.5 action (panel only; hidden in the sidebar).

### 3.7 Refresh
- Pull `listContainers()` + `listRegistrations(selectedId)` on tab show, on Refresh `[⟳]`, on `tree-changed` events (coalesced to one per 250 ms) and after a selected-row edit. No polling while the tab or panel is hidden (ARCH §6).
- Singleton instantiation has no event. While the tab is visible, re-pull the selected container's list every 2 s (cheap: one container). Shortcut accepted for v1; a resolve-time tap would replace it (same tap the roadmap names for "used by").

---

## 4. States

All through `<state-notice>` (SHELL §2). Copy final unless the PO changes it.

### 4.1 Default
As §2.1.

### 4.2 Empty selection
Container selected, no registration selected: F shows `.empty` "Select a service to see its registration and state."

### 4.3 Empty container (after filters)
```
+---------------------------------------+
| Root container · 0 of 61              |
|  No services match the filters.       |   .empty; with text filter: 'No services match "auth".'
|  [Show framework services]            |   text-btn, only when Framework is off and would match
+---------------------------------------+
```
No-registration app (impossible in practice, the root always has framework rows): list `.empty` "No registrations in this container."

### 4.4 Loading
- First load: "Loading services..." via the shell live region after 300 ms; panes blank `--bg` before that.
- Refresh: keep old content, `opacity: .6`, `aria-busy="true"` on the pane being loaded, 2px `--accent` bar at the top of that pane (static under reduced motion). No spinners in rows. Chips and filter stay usable.

### 4.5 Unsupported: Aurelia 1 (A7)
```
+------------------------------------------------------------------------------------------+
|[Au] Components  Timeline  Router  Services  Store                                   [⚙] |
+------------------------------------------------------------------------------------------+
|                                                                                          |
|   Not supported in this version                                                          |
|   The Services tab supports Aurelia 2. The component inspector still lists               |
|   dependencies for Aurelia 1.                                                            |
|                                                                                          |
+------------------------------------------------------------------------------------------+
```
`.notice`, not error. Tab stays visible (DC §7). Decided from `getApps()[n].version`. Chips, filter and split are not rendered.

### 4.6 Error
```
+---------------------------------------+-+------------------------------------------+
| ! Could not read containers           |:| ! Could not read AuthService             |
|   TypeError: c is undefined           |:|   ...                                    |
|   [Retry]                             |:|   [Retry]                                |
+---------------------------------------+-+------------------------------------------+
```
- Per zone (tree, list, detail) `.notice-error`, `role=alert` on first appearance, Retry re-runs only that zone's call, `aria-label="Retry containers"` etc. The other zones keep their last good content (ARCH §4.1 `{ error }` result).

### 4.7 Stale
Selected registration's container removed: keep the detail at 60% with header note "Container was removed" + button "Select parent container". Same pattern as the Components stale header.

### 4.8 Narrow (pane < 720px stacked; < 400px compact)
```
+------------------------------------------+
|[Au] Components Timeline Router Serv… [⋯] |   < 400px: tabs collapse to menu (SHELL §3.4)
+------------------------------------------+
| [App ✓][Fw][Res]                  [⟳]   |   chips shorten to Fw/Res below 400px (full name in aria-label)
| [ Filter services...                 ]   |
| v Root container                   14    |   C: tree, 30% of start
|     user-list                       2    |
+--------------- splitter -----------------+
| AuthService     singleton  app  ●        |   D: < 400px origin column hides (category is in detail);
| ApiClient       transient  app           |      state marker stays
+=============== splitter =================+
| AuthService                  [singleton] |   E: summary line wraps under the name
| v State                                3 |
|     user  {id: 4, …}                     |
+------------------------------------------+
```
- Container queries on the tab root and on each `<split-pane>` host (DC §8), never viewport queries.
- Below 400px the inner tree/list split collapses: the tree becomes a single-line `<select>`-like button "Container: Root container ▾" that opens the tree in a popover (`aria-haspopup=tree`). Reason: three stacked panes at < 400px leave < 60px each.
- No horizontal scroll (`scrollWidth <= clientWidth`): names ellipsize, lifetime column fixed width, badges never wrap.

---

## 5. Keyboard

| Where | Key | Action |
|---|---|---|
| Tab bar | Left/Right, Home/End | Shell tabs, Services included between Router and Store |
| Chips | Tab between chips, Space/Enter | Toggle `aria-pressed` (they are a `role=toolbar` group with roving tabindex: Left/Right inside, one tab stop) |
| Text filter | Escape | Clear; second Escape blurs to the list |
| Any place in tab | Ctrl/Cmd+F | Focus text filter |
| Container tree | DC §6 tree keys + type-ahead | Select container (selection follows focus after 150 ms, so arrowing does not hammer the hook) |
| Container tree | Tab | Move to registration list |
| Registration list | Up/Down, Home/End, type-ahead on name | Move + select (selection follows focus, detail loads after 150 ms) |
| Registration list | Enter | Move focus into the detail (first section header) |
| Detail | DC/SHELL inspector keys | Expand sections; Enter/F2 edits a value (State only) |
| Detail | Escape | Return focus to the selected list row |
| Inspector (Components) | Alt+S | Show container (when the action is visible) |
| Splitters | Arrows / Shift+Arrows / Enter / Home/End | SHELL §5.2 |

Tab order: tab bar -> chips (one stop) -> Refresh -> text filter -> container tree (one stop) -> inner splitter -> registration list (one stop) -> outer splitter -> detail toolbar -> detail sections.
No single-letter shortcuts (type-ahead).

Keyboard path for e2e: Tab to tablist -> Right x3 to Services -> Tab to chips -> Right to Framework -> Space (pressed) -> Space (unpressed) -> Tab x2 to filter -> type "auth" -> Tab to tree -> Tab to list -> Down/Enter on AuthService -> detail State section visible.

---

## 6. Accessibility

- Tree: `role=tree aria-label="Containers"`, `tree-view` markup contract from `controller-component-tree` §5. Count is part of the accessible name: `aria-label="user-list, 2 services"`.
- List: `role=listbox aria-label="Registrations in <container>"`. Each option's accessible name spells the row out: "AuthService, singleton, app, instantiated". Badges and markers are `aria-hidden`; the words carry the meaning.
- Chips: `role=toolbar aria-label="Service categories"`, each `<button aria-pressed>`; label is the full word even when shortened visually.
- Text filter: `<input type="search" aria-label="Filter services">`, `aria-controls` the listbox. Not a combobox (it filters in place, like the panel tree search).
- Live region: the one shell region. Messages: "4 services match" (debounced), "AuthService instantiated", "Container removed, showing <parent>", "<component> has no own registrations, showing <container>". Max one per 2 s for match counts.
- Errors: `role=alert` inline per zone.
- Contrast: lifetime, origin and counts in `--text-muted` (>= 4.5:1, SHELL §9); never `--text-faint` for text. Inside the selected row, secondary text switches to `--text` (SHELL §9 rule). ○/● marker shapes differ, so they also work in forced colors and for colour-blind users; add `@media (forced-colors: active)` outline for selected rows as in the component tree.
- Disabled-looking states are not used: missing actions are absent by design (no Instantiate), not disabled.

---

## 7. Contract notes (flagged for the Architect, not UI decisions)

ARCH §4 has no services types yet. The UI needs, JSON-safe:

```ts
export interface ContainerInfo {
  containerId: string;              // 'root:<appIndex>' or the owning componentId (aui-N)
  label: string;                    // 'Root container' or definition.name
  componentId: string | null;       // for highlight and Show container
  parentId: string | null;          // nearest listed ancestor
  ownCount: { app: number; framework: number; resource: number };
}
export interface ServiceRegistration {
  name: string;                     // friendlyName / class name / string key
  keyKind: 'interface' | 'class' | 'string' | 'other';
  lifetime: 'singleton' | 'transient' | 'instance' | 'callback' | 'alias' | 'array' | 'unknown';
  origin: 'app' | 'framework' | 'resource';
  instantiated: boolean | null;     // null where not applicable (transient, callback, alias, array)
  aliasOf?: string; count?: number;
}
// hook: listContainers(): ContainerInfo[] | { error }
//       listRegistrations(containerId): ServiceRegistration[] | { error }
//       getServiceState(containerId, name): <same shape property-list gets for a component> | { error }
//       setServiceProperty(containerId, name, path, value)  (or reuse setPropertyById with a service target)
```

1. `ownCount` per origin lets the tree show filtered counts without pulling every container's list.
2. Keying a registration by `name` within a container assumes names are unique per container; if not, the hook adds an index suffix (`name#2`).
3. `getServiceState` must read the cached instance **without** resolving (no `container.get` on a not-yet-instantiated singleton). The UI relies on that for A5.
4. The roadmap's A1 names only `listRegistrations(containerId)`; `listContainers` is my addition for the tree. If the Architect prefers, it can be folded into one `getServicesSnapshot()`.

---

## 8. Design constraints (implementation checklist)

- [ ] Only tokens from `tokens.css`: `--bg`, `--bg-toolbar` (chips row, detail toolbar), `--bg-inset` (filter input), `--bg-hover`, `--bg-selected`, `--bg-active` (pressed chip), `--text`, `--text-muted`, `--accent` (pressed chip underline, ● marker, focus ring, progress bar), `--accent-text`, `--danger`, `--divider`, `--divider-soft` (row lines, badge border), `--syntax-tag` (component names), `--syntax-name` (service names). No new tokens; no `--warn`.
- [ ] 12px UI / 11px code, `--row` 20px rows, 26px bars, `--radius` 2px, 12px indent per tree level, no shadows except the narrow container popover (§4.8).
- [ ] Reuse, no forks: `split-pane` (twice, nested), `tab-bar`, `tree-view`, `state-notice`, `<property-list>` (read-only for Registration, editable for State), inspector `.section` markup, `.notice`, `.notice-error`, `.empty`, `.empty.small`, `<mark>` style from the tree search.
- [ ] Pressed chip: `--bg-active` + `--text` (SHELL §9: pressed buttons use `--text`) + `aria-pressed="true"`; the ✓ glyph is `aria-hidden`.
- [ ] Template logic via getters (CLAUDE.md): `visibleRegistrations`, `headerSummary`, `stateMarker(row)`, `showStateSection`. New elements registered in the panel's `main.ts`.
- [ ] Container queries for 720px / 400px; no viewport media queries.
- [ ] One live region (shell), errors `role=alert` per zone.
- [ ] `chrome.*` only in the debug host; hook arguments via `JSON.stringify`.
- [ ] Both themes asserted in e2e by roles/states, no screenshots.

## 9. e2e hooks (for the QA spec)

- `role=tab[name="Services"]` exists in the panel tablist between Router and Store.
- Default filters: `role=listbox[name^="Registrations in Root container"]` contains the fixture app singleton, transient and instance rows; the component-level registration appears after selecting that component's container in `role=tree[name="Containers"]`. No option named `IEventAggregator`.
- Toggle `role=button[name="Framework"]` -> `aria-pressed="true"` and an `IEventAggregator` option appears.
- App singleton option name contains "not instantiated"; click the fixture button that uses it; within 3 s the name contains "instantiated" and selecting it shows `role=region[name="State"]` with a `property-list`.
- Not-instantiated selection shows text "Not instantiated yet" and no button matching `/instantiate|resolve/i`.
- Components tab: select the fixture component with a child container -> `Show container` -> Services tab `aria-selected="true"` and that container treeitem `aria-selected="true"`.
- v1 fixture: text "Not supported in this version", no `role=tree`.
- Viewport 380px: no horizontal scroll, chips read "Fw"/"Res" visually but keep full accessible names.

## 10. Open questions for PO / Architect

1. Own-registrations-only list (§3.2) vs an "Include inherited" toggle. Spec assumes own only for v1; a toggle can come later without layout change.
2. 2 s re-pull while visible (§3.7) to catch singleton instantiation. Acceptable cost per ARCH §6? Alternative is a resolve-time tap, which the roadmap defers.
3. `listContainers` is an addition to the roadmap's hook surface (§7.4).
