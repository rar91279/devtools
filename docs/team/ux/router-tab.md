# UX spec: Router tab (`router-tab`)

Owner: UI/UX. Status: input for the `router-tab` OpenSpec change. Binding together with `../design-constraints.md` (DC) and `../architecture.md` (ARCH).
Vue equivalent: Vue Router tab (routes, current route, history).
Scope: Aurelia panel only (DC §2: global features never appear in the Elements sidebar).

---

## 1. Anatomy

The Router tab uses the shared panel shell: `split-pane` (DC §2.1), left = routes/history, right = route detail.

```
+------------------------------------------------------------------------------------+
| [Au] Components  Timeline  Router  Store                    v2.0.0  [pick][hl][gear]| tab-bar 26px
+------------------------------------------------------------------------------------+
| Current  /users/2   url /users/2?tab=posts   title "User 2"          ● navigating  | A: current-route header 26px
+------------------------------------------------------------------------------------+
| Navigate [ /users/2                                          ] [Go]                 | B: navigate bar 26px
+-------------------------------------+-+--------------------------------------------+
| [Routes] [History 12]               | | /users/:id                 [Select in Components]| C: sub tab-bar | E: detail toolbar
+-------------------------------------+ +--------------------------------------------+
| v ● (root)          my-app          |:| v Route                                    |
|   ● users/:id       user-detail   <-|:|     path       users/:id                   |
|     about           about-page      |:|     finalPath  users/2                     |
|     home            home-page       |:|     component  user-detail  (aui-14)       |
|                                     |:|     title      "User 2"                    |
|                                     |:| v Params                               1   |
|                                     |:|     id: "2"                                |
|                                     |:| v Query params                         1   |
|                                     |:|     tab: "posts"                           |
|                                     |:| > Data                                 2   |
+-------------------------------------+-+--------------------------------------------+
  D: route tree (tree-view)                F: route detail (inspector sections + property-list)
```

| Zone | Content | Reuse |
|---|---|---|
| A Current-route header | `RouterSnapshot.current`: `path` (code font, bold), `url`, `title`. Right edge: "navigating" indicator while `isNavigating`. | Plain toolbar row, `--bg-toolbar` |
| B Navigate bar | Text input + "Go" button, inline result line below on failure | Toolbar input styles from the sidebar search input |
| C Sub tabs | `Routes` / `History N` (N = rows since last clear) | `tab-bar` (shared, nested `role=tablist`) |
| D Route tree | `RouteNodeInfo` tree. Row: disclosure, active marker, path (code font), component name right-aligned, muted | `tree-view` (shared) |
| D' History log | Navigation rows, newest at bottom, auto-scroll when already at bottom | Same row CSS as Timeline rows |
| E Detail toolbar | Selected route `path`, "Select in Components" button | Pane toolbar like the inspector breadcrumb bar |
| F Detail | Collapsible sections Route, Params, Query params, Data | `.section` markup from the inspector + `<property-list>` (read-only) |

Row anatomy (route tree):

```
| v ● users/:id ................................ user-detail |
  ^ ^ ^ path (--font-code, --text; ellipsis, full path in title)   ^ component (--text-muted, --size-code)
  | active marker: 6px dot, --accent; inactive rows: no dot, 6px spacer
  disclosure (existing .disclosure)
```

Row anatomy (history):

```
| 12:01:03.120  #7  start   users/2                     api  |
| 12:01:03.190  #7  end     users/2              70 ms        |
| 12:01:04.002  #8  cancel  admin              guard          |
| 12:01:05.410  #9  error   nope            ! Error: no route |
  time (--text-muted, code)  id  kind  instructions (code)  trigger / duration / error
```

- `kind` is the channel suffix (`navigation-start` -> `start`); full channel `au:router:navigation-start` in `title`.
- `error` rows: kind and message in `--danger`, plus a text "error" label (colour never the only signal). `cancel` rows: `--text-muted`. `end` rows show duration `end.t - start.t` for the same `id` (computed in UI, no contract change).
- Clicking a history row with `instructions` selects the matching active route in the tree if it still exists; otherwise nothing.

## 2. States

All states per DC §7. Copy is final unless the PO changes it.

### 2.1 Default (router present, route active)
As §1.

### 2.2 Empty: no router (`status: 'no-router'`)

```
+------------------------------------------------------------------------------------+
| [Au] Components  Timeline  Router  Store                                           |
+------------------------------------------------------------------------------------+
|                                                                                    |
|   No router registered                                                             |
|   This app does not use @aurelia/router. Register RouterConfiguration to          |
|   inspect routes.                                                                  |
|                                                                                    |
+------------------------------------------------------------------------------------+
```
- `.notice` (not `.notice-error`): it is a normal state, not a failure. Header, navigate bar, sub tabs and split are **not rendered**.
- Re-checked on `app-started` and when the tab is shown (router may register late).

### 2.3 Unsupported: v1 or `router-direct` (`status: 'unsupported'`)

```
|   Not supported in this version                                                    |
|   The Router tab supports @aurelia/router (Aurelia 2). Navigation is still        |
|   recorded in Timeline > Navigation.                                               |
```
- Same `.notice` pattern. The second line only when the Timeline Navigation layer actually records for that version (v1: `history` wrap per ARCH §7). The UI decides from `getApps()[n].version`; it does not need to know which router.
- Tab stays visible (do not hide silently, DC §7 "Partial / unsupported").

### 2.4 Loading
- First load: DC "Detecting" pattern inside the tab (`Loading routes...` after 300 ms, `aria-live=polite`).
- Refresh / navigation in progress (`isNavigating` or snapshot pending): keep old content, dim tree and detail to 60% (`opacity: .6`, same as `.controller-row.inactive`), 2px top progress bar in `--accent` under zone A. No spinners in rows. Navigate input stays enabled.

```
| Current  /users/1                                                ● navigating     |
|====================== (2px --accent bar) ==========================================|
| (tree + detail at 60%)                                                             |
```

### 2.5 Error (snapshot call returned `{ error }`)

```
+-------------------------------------+-+--------------------------------------------+
| ! Could not read routes             |:| ! Could not read route details             |
|   TypeError: x.node is undefined    |:|   ...                                      |
|   [Retry]                           |:|   [Retry]                                  |
+-------------------------------------+-+--------------------------------------------+
```
- Per pane `.notice.notice-error`, `role=alert`, "Retry" re-calls `getRouterSnapshot()`. Never a tab-wide error if only one part failed; header A shows last good value.
- Navigate failure is **not** a pane error: it is an inline line under the input (see §3.2).

### 2.6 Stale selection
Selected route is no longer in the tree after navigation:

```
| /users/:id   (not active)                  [Select current route]                  |
| v Route  ... (last known values, 60% opacity)                                      |
```
- Keep the detail, header note "Route is no longer active", button "Select current route" selects the deepest active node.
- If the user had not selected anything manually, selection follows the deepest active node automatically on each navigation (no stale state).

### 2.7 Empty selection
Nothing selected and no active route (router registered, not yet navigated): detail shows `.empty` "Select a route in the tree".

### 2.8 Empty history
`History` sub tab with no rows: `.empty` "No navigations yet. Navigate in the page or use the Navigate field."

### 2.9 Narrow (pane < 720px stacked, < 400px compact)

```
+------------------------------------------+
| [Au] Components Timeline Router  [⋯]     |
+------------------------------------------+
| /users/2                       ● nav     |  A: url and title move to the title attr / detail
| [ /users/2                     ] [Go]    |  B: input takes full width
| [Routes] [History 12]                    |
| v ● (root)            my-app             |
|   ● users/:id         user-detail        |  D: 40% height, min 96px
+=============== splitter =================+
| /users/:id             [Select in Comp.] |  < 400px: button becomes icon-only (aria-label kept)
| v Params                                 |
|     id: "2"                              |
+------------------------------------------+
```
- Container queries on the tab root (DC §8), not viewport queries.
- Collapse order in A: `title` hides first, then `url`; `path` and the navigating indicator always stay.
- Tree rows: component column hides < 400px (it is repeated in detail). Path ellipsizes; full path in `title`.
- History rows < 400px: time column drops milliseconds, trigger column hides.

## 3. Interactions

### 3.1 Route tree
- Data: `RouterSnapshot.tree`. Root row label `(root)` when `path === ''`.
- Active marker on every node with `active: true`; the deepest active node also gets bold path. Inactive nodes (configured but not rendered) render in `--text-muted`, no dot.
- Tree is fully expanded by default along the active chain; other branches collapsed. Expansion state persists per path for the session (in memory, not storage).
- Hover/focus on an **active** row highlights its component on the page through `highlight({ componentId })` (DC §5), cleared on leave/blur. Inactive rows have nothing to highlight.
- Selection is kept across refreshes by `path` (route config path is stable; `componentId` changes when the route re-renders).

### 3.2 Navigate input
- Placeholder: `Path, e.g. /users/2`. `aria-label="Navigate to path"`.
- Enter or "Go" calls `routerLoad(path)` via the host (`JSON.stringify` arg, ARCH §4.1). Trimmed empty input: Go disabled, Enter no-op.
- While pending: Go shows `aria-busy=true`, input stays editable, progress bar (§2.4).
- Result:
  - success: input keeps the value (easy re-try / edit), live region "Navigated to /users/2".
  - `false` / cancel: inline muted line `Navigation to /admin was cancelled` under the input.
  - error: inline line in `--danger` with `role=alert`: `Navigation to /nope failed: <message>`.
  The line clears on the next input edit.
- Prefill: double-click on a route row, or "Navigate here" in the detail toolbar of an active route with no unbound params, puts `finalPath` into the input and focuses it. It never navigates by itself.
- The value is page-bound data only through `JSON.stringify`. The UI never evals it (ARCH §4.1, trust boundary).

### 3.3 Route detail
- Sections (inspector `.section` markup, open state remembered like today's expanded sections):
  - **Route**: `path`, `finalPath`, `component` (name + `aui-N` muted), `title`. Rendered with `<property-list editable.bind="false">`.
  - **Params** (`params`), **Query params** (`queryParams`), **Data** (`data`): each `<property-list>`, count badge in the section header. Empty object -> `.empty.small` "None".
- Values are read-only in this iteration (editing params would mean navigating; use the Navigate input).
- **Select in Components**: switches to the Components tab (`tab-bar` API) and selects the component by `componentId`; follow-selection rules then apply (ARCH §5.1). Disabled with `title="Route is not active"` for inactive routes.
- Copy: `property-list` copy actions as today (`copyable` default true).

### 3.4 History
- Source: `navigation` `HookEvent`s (ARCH §4), pushed by the router tap in `src/hook/router.ts` whether or not Timeline recording is on. The Timeline Navigation layer has its own source (the Timeline's `publish` patch, `app-timeline-tab` D5); the router tap never writes Timeline rows and the Router tab never writes to the timeline (`router-tab` D6).
- Buffer: same cap as the timeline buffer setting (DC §5). "Clear" icon button in the sub-tab bar right edge clears only the Router history view.
- `dropped > 0` -> one muted row "N navigations dropped".
- Counter in the `History N` tab label updates live; announced only via the tab name (no live-region spam per row).

### 3.5 Live updates
- On `navigation` events with channel `navigation-end|cancel|error`, the tab re-pulls `getRouterSnapshot()` (one pull per event, coalesced to one per 100 ms). No polling while the panel is hidden (ARCH §6).

## 4. Keyboard

| Where | Key | Action |
|---|---|---|
| Tab bar | Left/Right | Switch panel tabs (shell) |
| Navigate input | Enter | `routerLoad` |
| Navigate input | Escape | Clear value; second Escape blurs to the tree |
| Sub tabs | Left/Right | Routes <-> History |
| Route tree | Up/Down, Home/End, Left/Right, type-ahead, Enter/Space | DC §6 tree pattern (shared `tree-view`); type-ahead matches path text |
| Route tree | Shift+Enter | Prefill Navigate input with `finalPath` and focus it (same as double-click) |
| Route tree / detail | Alt+C | Select in Components (when enabled) |
| History list | Up/Down, Home/End | Move between rows (roving tabindex, `role=list`/`listitem` is enough; it is not a grid) |
| History list | Enter | Select matching route (§1) |
| Splitter | arrows / Enter | DC §6 |

Tab order: tab bar -> Navigate input -> Go -> sub tabs -> tree (one stop) -> splitter -> detail toolbar -> detail sections.
`Ctrl/Cmd+F` is not bound in this tab (no filter); the browser default applies.

## 5. Accessibility

- Header A: `role=status` is **not** used for the whole header (too chatty). One shared polite live region (DC §6) announces: "Navigated to {path}", "Navigation cancelled", errors via `role=alert` line.
- Navigating indicator: text "navigating" next to the dot, dot `aria-hidden`. Motion: no pulse unless `prefers-reduced-motion: no-preference` (reuse the recording-dot rule).
- Active route: marker dot is `aria-hidden`; the treeitem gets `aria-current="location"` on the deepest active node and an `aria-describedby` hidden text "active" on every active node. Never colour alone.
- Inactive rows in `--text-muted` must keep 4.5:1 (do not use `--text-faint`, DC §3).
- History kinds carry text (`start/end/cancel/error`), colour is secondary.
- Navigate input: real `<input type="text">` with `<label class="sr-only">` or `aria-label`; inline result line linked with `aria-describedby`.
- "Select in Components" disabled state uses `aria-disabled="true"` + `title`, stays focusable so the reason is discoverable.
- Icon-only buttons (Clear, compact Select in Components) have `aria-label`.
- Both themes checked in e2e by role/state assertions (DC §9), no screenshots.

## 6. Design constraints (implementation checklist)

Tokens (from `src/sidebar/sidebar-app.css`, later `tokens.css`; no literal colours):

| Use | Token |
|---|---|
| Backgrounds | `--bg`, toolbars/header A/B `--bg-toolbar`, inputs `--bg-inset` |
| Row hover / selected / pressed | `--bg-hover`, `--bg-selected`, `--bg-active` |
| Active marker, progress bar, focus ring, Go (primary) | `--accent`; text on accent `--on-accent`; accent text `--accent-text` |
| Path, params keys, history instructions | `--font-code`, `--size-code`, `--syntax-name` for keys, values via `property-list` syntax classes |
| Component name, time, inactive rows, cancel rows | `--text-muted` |
| Error rows, Navigate error line | `--danger` |
| Success flash (optional, after Go) | `--ok`, text label included |
| Dividers | `--divider` (pane), `--divider-soft` (rows) |
| Sizes | `--row` 20px rows, toolbars 26px, `--radius` 2px, indent 12px per level |

No new tokens needed. Do not add `--warn` for cancel; muted is enough.

Reuse, do not fork:
- `split-pane`, `tab-bar` (panel tabs and the Routes/History sub tabs), `tree-view`, `state-notice`, inspector `.section` markup, `<property-list>` (read-only: `editable.bind="false"`), `.notice`, `.notice-error`, `.empty`, `.empty.small`, `.disclosure`, `.row-action`.
- History rows share CSS with Timeline rows (`app-timeline-tab`); if that change has not landed, the router change creates the row class in shared CSS, not tab-local.

Contract notes for the spec (not UI decisions, flagged for Architect):
1. `RouteNodeInfo` needs `componentId?: string` (`aui-N`, only on active nodes) for "Select in Components" and hover highlight. The `component` name alone cannot select an instance.
2. `active: boolean` implies the tree includes configured-but-inactive routes (from `IRouteContext.childRoutes`), while `Router.routeTree` only holds active `RouteNode`s. The spec must state which source fills inactive rows; the UI handles both (no inactive rows = only active chain shown).
3. `routerLoad` returns `Promise<boolean>`; the UI needs the error message for §3.2. Either `{ ok: boolean; error?: string }` or rely on the matching `navigation-error` event. Prefer the event (no contract change).

Out of scope (this iteration): editing params/query in place, path history recall in the Navigate input (Up/Down), route filter/search, multiple viewports side by side (viewport name can be added to the row later), `router-direct` and v1.

## 7. e2e hooks (for the QA spec)

- `role=tab[name="Router"]` -> panel; `role=tree[name="Routes"]` contains `treeitem` with text `users/:id` and `aria-current="location"` after navigating to `/users/1`.
- Header A text contains `/users/1`.
- Fill `role=textbox[name="Navigate to path"]` with `/users/2`, press Enter -> `expect(page).toHaveURL(/\/users\/2$/)`; History tab shows rows `start` and `end` for `users/2`.
- Select route -> `role=region[name="Params"]` contains `id` `"2"`; `Select in Components` switches `aria-selected` to the Components tab.
- No-router fixture variant -> text "No router registered", no `role=tree`.
- Narrow: viewport 380px -> no horizontal scroll (`scrollWidth <= clientWidth`), component column hidden.
