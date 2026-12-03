# UX spec: Router route details (`router-route-details`)

Owner: UI/UX. Status: input for the `router-route-details` OpenSpec change (A7 in `../angular-devtools-analysis.md`, R-2..R-5). Binding together with `../design-constraints.md` (DC) and `router-tab.md` (RT), which this spec extends. Nothing in RT changes unless this file says so.
Angular equivalent: Router Tree tab, route details, search and "Show full path".
Scope: Aurelia panel, Router tab only (`@aurelia/router`, Aurelia 2). Aurelia 1 and `router-direct` keep the RT §2.3 "Not supported" notice.

What is added:
1. Route tree: a search box with an `n / m` count and next/previous, a "Full path" toggle, a `lazy` marker and a redirect marker on rows.
2. Route detail: a **Config** section (`id`, `redirectTo`, `viewport`, `transitionPlan`, `caseSensitive`, `nav`, `fallback`) and a **Hooks** section (`canLoad`, `loading`, `loaded`, `canUnload`, `unloading`, from the component and from `@lifecycleHooks`).
3. "Open in Sources" for the route component and for each hook.

---

## 1. Anatomy

```
+-------------------------------------------------------------------------------------+
| Current  /users/2   url /users/2?tab=posts   title "User 2"                         | A (RT, unchanged)
| Navigate [ /users/2                                           ] [Go]                 | B (RT, unchanged)
+--------------------------------------+-+--------------------------------------------+
| [Routes] [History 12]            [⊘] | | users/:id        [⌖ Select in Components] [{}]| C | E: + Open in Sources
| [ Find route...      ] 2 / 5 [↑][↓] [/a/b]|:|--------------------------------------------|  G: search row (Routes only)
+--------------------------------------+ +--------------------------------------------+
| v ● (root)                  my-app   |:| v Route                                    |
|   ● users/:id          user-detail <-|:|     path        users/:id                  |
|     about               about-page   |:|     finalPath   users/2                    |
|     (default)            home-page   |:|     component   user-detail (aui-14)       |
|     reports       lazy (not loaded)  |:|     title       "User 2"                   |
|     old-users        → users/:id     |:| v Config                                   |
|                                      |:|     viewport        "default"              |
|                                      |:|     transitionPlan  "replace"              |
|                                      |:|     caseSensitive   false                  |
|                                      |:|     nav             true                   |
|                                      |:| v Hooks                                 2  |
|                                      |:|     canLoad    user-detail          [{}]   |
|                                      |:|     loading    AuthHooks (lifecycle) [{}]  |
|                                      |:| > Params                                1  |
|                                      |:| > Query params                          1  |
|                                      |:| > Data                                  1  |
+--------------------------------------+-+--------------------------------------------+
```

| Zone | Content | Reuse |
|---|---|---|
| G Search row | Second toolbar row under the sub tabs, only while the Routes sub tab is shown. `<input type="search">`, match count `n / m`, previous and next icon buttons, "Full path" toggle at the right edge | Same markup and classes as the Components tab search (`.search-input.tree-search`, `.tree-count`), `.icon-btn` |
| D Route tree | RT tree, plus the row markers below | `tree-view` with its `filter` bindable (in-place filter, ancestors kept, match highlight, `matchCount`) |
| E Detail toolbar | RT toolbar plus an icon-only "Open in Sources" button `{}` for the route component | `.icon-btn`, same glyph and label as the inspector's Open in Sources |
| F Config | `<property-list editable.bind="false">` | `property-list` |
| F Hooks | One row per implemented hook: hook name, owner, Open in Sources | `.section` markup; rows reuse `property-list` row CSS (`.prop-row`, key/value columns) with a `.row-action` button; no new component |

Section order in F: Route, Config, Hooks, Params, Query params, Data. Config and Hooks are expanded by default the first time; open state is remembered like the RT sections.

Row anatomy (route tree, extended):

```
| v ● users/:id ................................. user-detail |   loaded component
|     reports ......................... lazy  (not loaded)    |   lazy, never activated
|     reports ......................... lazy  report-page     |   lazy, loaded
|     old-users ........................ → users/:id          |   redirect route
  path or full path (code font)          badges (--text-muted, --size-code)
```

- `lazy` is a `TreeBadge` (`{ text: 'lazy', word: 'lazy' }`) placed before the component badge. It stays after the route loads: it describes the config, not the load state.
- An unloaded lazy route has no component name. Its component badge reads `(not loaded)`.
- A redirect route has no component. Its badge is `→ <redirectTo>`, with the word `redirects to <redirectTo>` for the accessible name.
- Badge words are already part of the row's accessible name and of search matching in `tree-view`. Nothing new is needed in `tree-view`.

## 2. States

All of DC §7 and RT §2 still apply. New or changed states:

### 2.1 Search, no match

```
| [ Find route: xyz    ] 0 / 6 [↑][↓] [/a/b]|
|   No routes match "xyz".  [Clear search]  |
```
- `.empty` text plus a `text-btn`, the same copy pattern as the Components tab ("No components match ..."). Previous and next are `aria-disabled="true"`.
- The detail keeps the selected route, even when the filter hides its row.

### 2.2 Search while the snapshot refreshes
- The filter stays applied to the new tree. The count updates. The current match stays the current match if its route id still exists, otherwise the index resets to the first match without moving focus.

### 2.3 Lazy route, not loaded yet

```
| v Route                                    |
|     path        reports                    |
|     component   (lazy, not loaded)         |
| v Config  ...                              |
| v Hooks                                    |
|     Hooks are known after the route loads. |
```
- `.empty.small` in Hooks. The Open in Sources button in E is `aria-disabled="true"` with `title="Component is not loaded yet"`.
- The UI never triggers the lazy import to read hooks. Loading code is the app's decision.

### 2.4 Redirect route
- Route section: `component` row is left out, `redirectTo` is shown in Config. Hooks: `.empty.small` "Redirect routes have no component". Open in Sources and Select in Components are disabled with that reason as `title`.

### 2.5 No hooks
- Hooks section count `0`, body `.empty.small` "None". The section is still rendered (not hidden, DC §7).

### 2.6 Config read error
- If the hook returns an error for config or hooks only, show `state-notice` `state="error"` inside that one section with Retry (re-pull the snapshot). The other sections render normally. Never a pane-level error for one section (DC §7).

### 2.7 Open in Sources failed
- `inspect()` cannot open a native or bound function. Inline line under the detail toolbar, `role=alert`, `--danger`: `Could not open user-detail in Sources: <message>`. It clears on the next selection. Same pattern as the inspector's `navError`.

### 2.8 Loading
- RT §2.4 unchanged. Config and Hooks dim with the rest of the detail. No per-section spinner.

### 2.9 Narrow (pane < 720px stacked, < 400px compact)

```
+------------------------------------------+
| [Routes] [History 12]               [⊘]  |
| [ Find route...       ] 2/5 [↑][↓] [/a]  |  G: input shrinks first, min 96px
| v ● (root)                               |
|   ● users/:id        lazy                |  < 400px: component badge hides, lazy stays
+=============== splitter =================+
| users/:id                     [⌖] [{}]   |  < 400px: icon-only buttons, aria-label kept
| v Config                                 |
|     viewport  "default"                  |
| v Hooks                               2  |
|     canLoad  user-detail  [{}]           |  owner column ellipsizes, full text in title
+------------------------------------------+
```
- Container queries on the tab root (DC §8). Collapse order in G: the "Full path" toggle label becomes icon-only, then the count drops the total (`2` instead of `2 / 5`, total in `title`). The input, previous and next never hide.
- The `lazy` badge stays visible at every width because it carries meaning the detail repeats only after selection. The component badge hides below 400px (RT §2.9).
- With "Full path" on, long paths still ellipsize at the end as today (no left-side ellipsis), full text in `title`.

## 3. Interactions

### 3.1 Search
- Placeholder `Find route...`, `aria-label="Find route"`. Debounce 150 ms (DC §5). Matches path text (segment or full path, whichever is shown), component name, `lazy` and redirect target, case-insensitive, through `tree-view` `filter`.
- The count shows `current / total`. Before the first Enter it shows `total` only.
- Enter moves to the next match, Shift+Enter to the previous, wrapping at both ends. Moving to a match **selects** the route and scrolls it into view; focus stays in the input so the user can keep pressing Enter. ArrowDown moves focus to the current match row in the tree.
- Previous and next buttons do the same as Shift+Enter and Enter.
- Escape clears the text; a second Escape moves focus to the tree (RT pattern of the Navigate input).
- The search text lives in memory for the session, like expansion state. It is not stored.
- This is the same cycling behaviour as A9 `tree-search-cycling`. Build it once (shared helper over `tree-view` matches) so A9 reuses it in the Components tab.

### 3.2 Full path toggle
- Icon button with text, `aria-pressed`, label "Full path", `title="Show the full path of each route"`. Off by default. Stored per viewer in `localStorage` (try/catch, like the split size), because it is a display preference.
- On: each row label is the joined configured path of its ancestors, `users/:id/posts`, root stays `(root)`, empty child paths show the parent path plus `(default)`. Off: the segment as today.
- The indent stays in both modes so the structure is still visible.
- Changing it keeps the selection and focus on the same route id.

### 3.3 Selection and reveal (lesson 3)
- Single click on a row only selects (RT). Double click keeps the RT meaning: prefill the Navigate input. It never opens Sources and never navigates.
- Search next/previous selects, it never navigates or opens Sources.

### 3.4 Open in Sources
- Detail toolbar `{}` button: `inspect()` on the route component class (`definition.Type`, or the loaded lazy result). Hook rows `{}`: `inspect()` on the hook function (component prototype method, or the `@lifecycleHooks` class method).
- The UI sends only the route id and hook name to the host. The hook resolves the function in the page; the UI never builds an eval string from page data (ARCH §4.1, trust boundary).
- After success Chrome switches to Sources by itself. No live-region message is needed; failure follows §2.7.

### 3.5 Config values
- Always shown, with their effective value: `viewport` (resolved name, `"default"` when not set), `transitionPlan`, `caseSensitive`, `nav`.
- Shown only when set: `id` (when it differs from the path), `redirectTo`, `fallback`.
- `fallback` as a string or the component name; a function fallback shows `ƒ fallback` and gets its own Open in Sources row action.
- Read-only. Copy stays enabled (`copyable.bind="true"`).

### 3.6 Hooks
- Lists only implemented hooks, in lifecycle order: `canLoad`, `loading`, `loaded`, `canUnload`, `unloading`.
- Owner column: component name for component hooks; `<ClassName> (lifecycle)` for `@lifecycleHooks` classes. Minified class names show as they are; the owner is still useful together with Open in Sources.
- Read from the component definition, so they are available for inactive, non-lazy routes too.
- Count badge in the section header (RT section-count style).

## 4. Keyboard

New and existing bindings in the Router tab, checked against Chrome, DevTools and the panel:

| Where | Key | Action | Clash check |
|---|---|---|---|
| Router tab, focus anywhere in the visible tab | Ctrl/Cmd+F | Focus and select the route search, switching to the Routes sub tab | Same as Components and Services tabs. Inside the extension panel the keydown reaches the page first and `preventDefault` stops DevTools' own find bar, as in those tabs |
| Search input | Enter / Shift+Enter | Next / previous match | None (input-local) |
| Search input | Escape, Escape | Clear, then focus the tree | RT pattern; Escape is also the picker cancel, which runs first in capture phase only while the picker is active |
| Search input | ArrowDown | Focus the current match row | Components tab pattern |
| Router tab | Alt+O | Open the selected route's component in Sources | Same meaning as the inspector's Alt+O. **Requires a fix**, see below |
| Router tab | Alt+C | Select in Components | Existing (RT) |
| Route tree | Shift+Enter | Prefill Navigate | Existing (RT) |
| Hook row button | Enter / Space | Open that hook in Sources | Native button |

Not bound, on purpose:
- Full path toggle: no shortcut. Alt+F opens the Chrome menu on Windows and Linux; Ctrl+Shift+F is DevTools "search all sources". A mouse/Tab-reachable toggle is enough for a display preference.
- F3 / Ctrl+G for next match: F3 and Ctrl+G are Chrome find-next, and Ctrl+G is "go to line" in Sources. Enter/Shift+Enter in the input covers it.
- Panel-level Alt+P, Alt+H (shell), Alt+E, Alt+S (inspector), Ctrl+[ / Ctrl+] (tab cycling) and the Timeline's Ctrl+E / Ctrl+L / Ctrl+F are untouched. The Router tab does not use Alt+E (it has no element to reveal; Select in Components then Alt+E covers it).

Scope rule (lesson 2): the Router tab's shortcuts must work with focus anywhere in the visible tab, including the tab bar and splitter, not only inside the tab root. Bind them on `window` like the inspector does, and act only while the Router tab panel is not `hidden`.

**Clash to fix in this change:** `inspector-view` binds Alt+E/O/S on `window` and checks only `this.component`. The Components tab stays attached while hidden (`hidden.bind` in `panel-app.html`), so today Alt+O in the Router tab opens the *Components* selection in Sources. Before the Router tab adds Alt+O, the inspector handler must also return when its host is inside a `hidden` tab panel (`host.closest('[hidden]')`). The Router handler uses the same guard. A unit test covers "Alt+O in the Router tab does not call the inspector's openInSources".

`aria-keyshortcuts`: `Alt+O` on the E toolbar button, `Control+F Meta+F` on the search input.

Tab order: tab bar -> Navigate input -> Go -> sub tabs -> Clear -> search input -> previous -> next -> Full path -> tree (one stop) -> splitter -> detail toolbar (Select in Components, Open in Sources) -> sections (header buttons, then hook row buttons).

## 5. Accessibility

- Search: `<input type="search">` with `aria-label="Find route"`, `aria-describedby` pointing at the count. The count is plain text; changes are announced through the shared polite live region only on Enter/previous/next ("Match 2 of 5: users/:id") and on zero matches ("No routes match xyz"), not on every keystroke.
- Previous and next: icon buttons with `aria-label="Previous match"` / `"Next match"`, glyphs `aria-hidden`.
- Full path: `button` with `aria-pressed`; visible text "Full path" (icon-only below 400px keeps `aria-label`).
- Lazy and redirect markers are text, not colour, and are part of the treeitem's accessible name through badge words (`users/:id, lazy, report-page`).
- Hook rows: each `{}` button has `aria-label="Open canLoad of user-detail in Sources"`. The detail toolbar button: `aria-label="Open user-detail in Sources"`.
- Disabled actions use `aria-disabled="true"` plus `title` with the reason and stay focusable (RT §5).
- Config booleans render through `property-list` syntax classes and their text (`true`/`false`), never as a coloured dot.
- No new colour use. `--text-muted` for badges keeps 4.5:1; `--text-faint` is not used (DC §3).

## 6. Design constraints (implementation checklist)

Tokens (`src/sidebar/tokens.css`; no literal colours, no new tokens):

| Use | Token |
|---|---|
| Search input | `--bg-inset`, existing `.search-input` |
| Match highlight in rows | existing `tree-view` match style |
| `lazy`, redirect and component badges | `--text-muted`, `--font-code`, `--size-code` (existing `.node-kind`) |
| Count `n / m` | existing `.tree-count` |
| Full path pressed state | `--bg-active` + `--accent-text`, same as other `aria-pressed` toggles |
| Hook names, config keys | `--syntax-name` via `property-list` |
| Open in Sources failure line | `--danger` |
| Sizes | `--row` 20px rows, 26px toolbar rows, `--radius` 2px |

Reuse, do not fork:
- `tree-view` `filter`, `matchCount` and `focusRow` for search; extend `tree-view` only with what cycling needs (an ordered list of match ids), shared with A9.
- `property-list` (read-only) for Route and Config; the inspector's Open in Sources glyph and label; `state-notice` for section errors; `.section`, `.section-count`, `.empty.small`, `.icon-btn`, `.text-btn`, `.row-action`.
- No new custom element is needed. If the hook row turns out to need one, it goes in `src/sidebar/components/` and is registered in `src/panel/main.ts`.
- Template logic through getters (`searchCountText`, `hookRows`, `configProperties`, `openSourceDisabled`), per CLAUDE.md.

Contract notes for the spec (flagged for the Architect, not UI decisions):
1. `RouteNodeInfo` gains `config: { id?, redirectTo?, viewport, transitionPlan, caseSensitive, nav, fallback? }`, `lazy: boolean`, and `hooks: { name: 'canLoad' | 'loading' | 'loaded' | 'canUnload' | 'unloading'; owner: string; source: 'component' | 'lifecycle' }[] | null` (`null` = not known yet, lazy and not loaded).
2. A new host call `openRouteSource(routeId, hookName?)` that resolves the function in the page and calls `inspect()`; returns `{ error }` on failure. Arguments are passed through `JSON.stringify` (ARCH §4.1).
3. Fields are read from `RouteConfig` and `CustomElementDefinition` by public names (`router/src/route.ts`, `component-agent.ts`), so the minified build behaves the same.

## 7. e2e hooks (for the QA spec)

- Fixture: add one lazy route (for example `{ path: 'reports', component: () => import('./report-page') }`) and one hook (`canLoad` on `UserDetail`), plus a redirect route. Tests encode the requirement, not the fixture's current shape.
- Select `users/:id` -> `role=region[name="Config"]` contains `viewport`; `role=region[name="Hooks"]` contains `canLoad`.
- Before visiting `/reports`, the treeitem accessible name contains `lazy` and the detail shows `(lazy, not loaded)`; after navigating there it shows the component name and still `lazy`.
- `Ctrl+F` with focus on the Router tab button focuses `role=searchbox[name="Find route"]`. Type `user`, press Enter twice -> the selected treeitem changes and wraps; the count text matches `/\d+ \/ \d+/`.
- Toggle `role=button[name="Full path"]` -> a nested route's treeitem text is its joined path; `aria-pressed="true"`; reload the panel -> still pressed.
- Alt+O with a route selected: unit test on the eval string / host call (`inspect(` with the component class); through the real DevTools CDP path (`e2e/tests/store-devtools.spec.ts` pattern) the Sources panel opens. Alt+O in the Router tab does not trigger the Components inspector.
- Single click on a row does not change the page URL and does not open Sources.
- Narrow 380px: no horizontal scroll; `lazy` badge visible, component badge hidden; search input, previous and next visible.
