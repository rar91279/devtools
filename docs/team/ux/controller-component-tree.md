# UX spec: `controller-component-tree`

Owner: UI/UX. Inputs: `../design-constraints.md` (binding), `../architecture.md` (§3.4 identity, §4 `ComponentNode`/`ComponentTreeSnapshot`, §4.1 `watchComponent`/`setPropertyById`, §5 `tree-changed`/`property-changed` push), `../roadmap.md` feature 3.
Vue equivalent: Components tab (tree on the left, inspector with live, editable state on the right).
Surface: the **Components tab of the Aurelia panel** (tree + inspector). The Elements sidebar gets only the search a11y fix (combobox) and live values in its inspector; it does not get the tree back.

Scope rule: reuse what exists. This change adds **one** new shared component, `tree-view`, and changes behaviour (not layout) of `property-list` and the sidebar search. Everything else (`split-pane`, `tab-bar`, `state-notice`, `inspector-view`, `tokens.css`) comes from `aurelia-panel-shell`.

---

## 1. Anatomy

```
Components tab (pane >= 720px)
+---------------------------------------+-+--------------------------------------------------+
| [Q Find component...     ][x] [↻]     | | my-app › section › counter            [<>] [{}]  |  <- pane toolbars, 26px
+---------------------------------------+ +--------------------------------------------------+
| v my-app                              |:| v Bindables                                   2  |
|   v counter                           |:|     label: "Main Counter"                        |
|   > counter                           |:|     value: 3                                     |
|   v if                     tc         |:| v Properties                                     |
|       toggled-panel                   |:|     count: 3      <- flashes --bg-selected 1x     |
|   v repeat                 tc   3     |:| > Lifecycle                                      |
|     > user-card                       |:| > Dependencies (DI)                              |
|     > user-card                       |:| > Template / bindings                            |
|     > user-card                       |:|                                                  |
|   > plain-ce        containerless     |:|                                                  |
|   > shadow-card            #shadow    |:|                                                  |
+---------------------------------------+-+--------------------------------------------------+
 [aria-live: "Tree updated, 12 components"]  (visually hidden)
```

Row anatomy (one row = `--row` 20px):

```
|<-- indent 12px * min(level-1, 16) -->|[▸]| name ................ [badges]|
                                        |    ^ ellipsis, full name in title
                                        ^ 12px disclosure, or 12px spacer
```

| Part | Content | Token / class |
|---|---|---|
| Disclosure | Existing `.disclosure` / `.disclosure.open` / `.disclosure-spacer` from sidebar CSS. Not focusable (`tabindex=-1`), click only; keyboard uses the row | reuse |
| Name | `ComponentNode.name`, plain text, no `<…>` brackets (brackets are reserved for the breadcrumb / inspector title) | `--font-code`, `--size-code`, `--syntax-tag` for `custom-element`, `--syntax-attr` for `custom-attribute` and `template-controller`, `--text-muted` for `synthetic` |
| Badges | Right-aligned, `--size-code` (11px), `--text-muted`, no fills. Max 2 visible, in this order: `tc` (template controller), `containerless`, `#shadow` (inShadowRoot), `attr` (custom attribute), child count on collapsed repeat (`3`) | `.node-kind` (exists) |
| Search hit | Matched substring wrapped in `<mark>` | `mark { background: var(--bg-selected); color: inherit; }` — no new colour |
| Selected | Row background | `--bg-selected`; text stays `--text` (never magenta text on magenta tint) |
| Hover | Row background | `--bg-hover` |
| Focus | `:focus-visible` 2px `--accent` outline, offset -2px (inside the row so it is not clipped by the scroller) | existing rule |
| Multi-app | One root row per app: `app #1 my-app`, `app #2 …`. Only when `apps.length > 1`; otherwise the root CE is level 1 | `--text-muted` prefix |

Decisions:
- **Template controllers are rows** (`if`, `repeat`, `with`, `switch`, `au-slot`, `portal` …) because the acceptance says the `if`/`repeat` must appear with the correct parent, and toggling `if` must add/remove nodes. They are visually quieter (attr colour + `tc` badge). Settings toggle "Show template controllers" is **out of scope** (named, not built).
- **Custom attributes** follow the existing "show custom attributes in tree" setting from design-constraints §5 (default on).
- **Repeat views** are not rows; the repeated CE children hang directly under `repeat`. Synthetic views without a CE add nothing.
- Indent: 12px per level (design-constraints §4; today's sidebar uses 14px, the new component uses 12). Depth > 16 stops indenting; `title` shows "Depth N".

## 2. States

All states use `state-notice` / `.notice` / `.empty` from the panel shell. The tree pane and the inspector pane have **independent** states.

### 2.1 Default
See §1.

### 2.2 Loading (first snapshot, or refresh)

First load (no previous tree): rows area shows nothing for 300ms, then `Looking for components…` as `.empty`. No spinner.

Refresh / re-snapshot (previous tree exists):
```
+---------------------------------------+
| [Q Find component...     ]     [↻]    |
|▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔                    |  <- 2px top progress bar, --accent, indeterminate
| v my-app                              |  <- old rows stay, opacity .6, still focusable
|   > counter                           |
+---------------------------------------+
```
- `aria-busy="true"` on the `role=tree` while loading. Focus and selection are **not** moved.
- Refresh button `aria-disabled="true"` while busy (keeps focus, ignores clicks).
- Progress bar animation only under `prefers-reduced-motion: no-preference`; otherwise static bar.

### 2.3 Empty

```
+---------------------------------------+-+--------------------------------------+
| [Q Find component...     ]     [↻]    | |                                      |
|                                       | |  Select a component in the tree or   |
|  No components found in this app.     | |  pick one on the page.               |
|  [Refresh]                            | |                                      |
+---------------------------------------+-+--------------------------------------+
```
- Tree empty (app detected, root has no children): `.empty` "No components found in this app." + text button `Refresh`.
- Search with no hits: tree rows hidden, `.empty.small` "No components match "foo"." + `Clear search` text button. Do not show the app-empty copy.
- Inspector empty (nothing selected): copy above, from design-constraints §7.
- Not detected / disabled / reloaded: owned by the panel shell, the tab content is not rendered.

### 2.4 Error

Per pane, never global (architecture §4.1: hook returns `{ error }`).
```
+---------------------------------------+-+--------------------------------------------------+
| [Q Find component...     ]     [↻]    | | counter                               [<>] [{}]  |
| ! Couldn't read the component tree.   | | v Properties                                     |
|   TypeError: x is undefined   [Retry] | |   ! Couldn't watch this component; values may be |
| v my-app            (last good tree)  | |     stale. Polling every 500ms.                  |
|   > counter                           | |     count: 3                                     |
+---------------------------------------+-+--------------------------------------------------+
```
- Tree error: `.notice-error` (`role=alert`) above the rows; keep the last good tree under it (dimmed .6) if there is one. Message = first line of `error`, ellipsized, full in `title`. `Retry` re-runs `getComponentTreeV2`.
- Watch fallback (`watchComponent` returned false, e.g. v1 or plain fields): **not** an error. One `.empty.small` line under the Properties header: "Live updates unavailable; refreshing every 500ms." (architecture §5 fallback). No alert.
- Edit error (`setPropertyById` returned `{ error }`): the edited row reverts to the old value, shows `--danger` text "Couldn't set value: <msg>" under the row for 4s or until next edit, announced via `role=alert`.

### 2.5 Stale (selected node detached)

```
+--------------------------------------------------+
| ⚠ Component was detached         [Select parent] |  <- header note, --bg-inset, 1px --divider bottom
| counter   (detached)                    [<>][{}] |  <- title in --text-muted
| v Properties                                     |
|     count: 3                                     |  <- last known values, read-only (no editable class)
+--------------------------------------------------+
```
- Triggered when a `tree-changed` push lists the selected `componentId` in `removed`, or when a snapshot no longer contains it.
- Inspector keeps last values; editing and `$observers` subscription are off (`unwatchComponent`).
- `Select parent` selects the nearest ancestor id still present (remember the ancestor chain at selection time). If none, it selects the app root.
- The tree pane shows no ghost row; the tree just loses the node. Announce once via the polite region: "Selected component was detached."
- If the same `aui-N` reappears (WeakRef still alive, e.g. `if` re-attached the same controller), clear the stale header and resume watching.
- Icon: inline SVG warning glyph in `--text-muted` (no `--warn` token needed; the copy carries the meaning).

### 2.6 Narrow (pane < 720px: stacked, per panel shell §2.2)

```
+--------------------------------------------+
| [Q Find component...           ][x] [↻]    |
| v my-app                                   |
|   v counter                                |
|   > shadow-card                  #shadow   |   <- badges collapse to 1, then 0 under 280px
+====================== splitter ============+
| ⚠ Component was detached    [Select parent]|
| counter                         [<>][{}]   |
| v Properties                               |
|     count: 3                               |
+--------------------------------------------+
```
Rules, by tree-pane width (container query on the tree pane, not the viewport):
- `< 280px`: badges hidden except `#shadow`/`containerless` collapse to a single 6px dot (`--text-muted`) with the badge text in `title` and in the row's accessible name.
- `< 200px`: refresh button moves into the search field's trailing slot as icon; search stays visible always.
- Names ellipsize; the tree pane scrolls horizontally only inside itself when indent + name exceed width (design-constraints §8). Page never scrolls horizontally.

## 3. Interactions

### 3.1 Selection
- Click row or Enter/Space on focused row = select. Selecting: sets `aria-selected=true`, loads the inspector, calls `watchComponent(id)` (and `unwatchComponent(prevId)`), posts selection sync (architecture §5.1).
- **Focus is not selection.** Arrow keys move focus only (and drive hover highlight once `overlay-highlight-and-reveal` ships). This avoids firing an inspector load + watch per keystroke. (Vue does select-on-focus; we deliberately don't, because each selection costs an eval round-trip.)
- Selection key is `componentId` (`aui-N`). After any refresh / `tree-changed`:
  1. If the selected id is still present: keep selection, keep focus on it, expand its ancestors if they were collapsed by a re-render.
  2. If the focused (but not selected) id is gone: move focus to the next sibling, else previous sibling, else parent. Never drop focus to `<body>`.
  3. Expanded state is kept in a `Set<componentId>` and survives refresh. New nodes are collapsed unless their parent is expanded and they are at level <= 3 (first load auto-expands to level 3).
- Sibling insertion (e.g. "Add User" adds a `user-card`): the selected row stays selected and does not jump in viewport (keep `scrollTop` anchored to the selected row's offset).
- Elements -> tree (follow on): select and `scrollIntoView({ block: 'nearest' })`, expand ancestors.

### 3.2 Live updates
- `tree-changed` push → debounced re-snapshot (100ms, trailing) → diff-apply by id. One polite announcement per settled update, **only if the count changed**: "Tree updated, N components." Rate-limited to 1 per 2s.
- `property-changed` push for the selected id → update that row's value in `property-list` in place. No re-render of the section, no scroll jump, no focus loss.
- Change cue: the value cell gets `--bg-selected` background for 600ms, then removed. Under `prefers-reduced-motion: reduce` it is an instant on/off (no fade). Never announce property changes via live region (too chatty); the inspector title gets `aria-describedby` to a hidden "Live" hint instead.
- While the user is **editing** a value, incoming pushes for that property are held and applied on commit/cancel (no overwrite under the caret).

### 3.3 Editing (property-list)
Existing behaviour: double-click a value to edit, Enter commits, Escape cancels, blur commits. Required changes:
- Keyboard entry to edit: property rows become focusable (roving tabindex inside the section, same `tree-view`-like pattern is **not** needed — a simple list with Up/Down is enough) and **Enter or F2** starts editing the focused editable value. Today it is mouse-only (dblclick), which breaks the "full keyboard path" in design-constraints §6.
- Commit calls `setPropertyById(componentId, name, value)` (uses `$observers[prop].setValue` when present). The page updates through Aurelia's own binding; the inspector then receives the `property-changed` push. Do **not** optimistically update the row; show the committed text dimmed .6 until the push or the call result arrives (max 500ms, then fall back to the returned value).
- Escape inside the editor cancels and returns focus to the row, not to the tree.

### 3.4 Search (panel, filter in place)
- Input debounced 150ms; case-insensitive substring on `name` (and badge words `tc`, `containerless`, `shadow`, so "shadow" finds shadow-DOM CEs).
- Result: matching rows get `<mark>`; their ancestors stay visible (force-expanded **for the filter only**, user expanded set untouched); all others are `hidden`. Clearing the query restores the previous expanded state exactly.
- Status text right-aligned inside the field: `3 / 12` (`--text-muted`), also exposed via `aria-describedby` on the input.
- Enter in the search: move focus to the first match row (does not select). Shift+Enter: last match. Escape: clear the query; second Escape: return focus to the previously focused row (design-constraints: "Escape clears then blurs").
- Down from the search field: focus first visible row.
- Selection is preserved when it is filtered out; the inspector keeps showing it; the breadcrumb is unaffected.
- In the panel the search is a plain `role=searchbox` (`<input type=search>`) with `aria-controls` pointing at the tree. It is **not** a combobox because it does not own a popup.

### 3.5 Search (Elements sidebar, dropdown) — a11y fix only
Markup stays (dropdown `role=listbox`). Change the input to:
```html
<input role="combobox" aria-autocomplete="list" aria-expanded="${isSearchOpen}"
       aria-controls="search-results" aria-activedescendant="${activeSearchId}">
<div id="search-results" role="listbox"> <div role="option" id="search-opt-${$index}" aria-selected=...>
```
- Focus stays in the input; Up/Down change `aria-activedescendant` (no DOM focus move). Enter selects, Escape closes then clears.
- Option ids must be stable per render (`search-opt-<componentId>` preferred over index).

### 3.6 Toolbar (tree pane)
`[search][refresh]` only. Refresh = icon button `aria-label="Refresh component tree"` (existing SVG). Expand all / collapse all are out of scope (use `*` / Left on root).

### 3.7 Context / extras (out of scope, named)
Right-click menu, "Scroll to component", "Store as global variable", drag-resize of badges column, virtualisation (>500 rows; architecture §6 says out of scope), show-template-controllers toggle.

## 4. Keyboard

Tree (focus on a `treeitem`):

| Key | Action |
|---|---|
| Down / Up | Next / previous **visible** row |
| Right | Collapsed: expand. Expanded: focus first child. Leaf: nothing |
| Left | Expanded: collapse. Otherwise: focus parent |
| Home / End | First / last visible row |
| Enter / Space | Select focused row (load inspector) |
| `*` | Expand all siblings of the focused row (optional per §6; cheap, include) |
| Printable chars | Type-ahead: buffer chars, 500ms reset; focus next visible row whose name starts with the buffer (wraps; search from the row after focus). Repeated same char cycles. Ignored when Ctrl/Alt/Meta held |
| Tab | Leaves the tree to the inspector (one tab stop for the whole tree) |
| Ctrl/Cmd+F | Focus panel search (handled at tab level, `preventDefault` so DevTools' own find does not open while focus is in the panel) |
| F5 / Ctrl+R | Not intercepted (DevTools reload semantics stay) |

Inspector:

| Key | Action |
|---|---|
| Up / Down | Move between property rows of a section |
| Right / Left | Expand / collapse an object value |
| Enter / F2 | Edit focused editable value |
| Enter (in editor) | Commit |
| Escape (in editor) | Cancel, focus back to row |
| Escape (in stale header) | none; `Select parent` is a normal button |

## 5. Accessibility

Tree markup (contract for `tree-view` and its unit/Playwright checks):
```html
<div role="tree" aria-label="Components" aria-busy="false" aria-multiselectable="false">
  <div role="treeitem" id="tree-aui-12" tabindex="0"           <!-- exactly one tabindex=0 -->
       aria-level="2" aria-expanded="true" aria-selected="true"
       aria-setsize="4" aria-posinset="1"
       aria-label="counter, template controller, containerless"> <!-- name + badge words -->
    ...
  </div>
  <div role="group"> ...child treeitems... </div>              <!-- OR flat list with aria-level; pick flat (existing pattern) -->
</div>
```
- **Flat rendering** (as today: one `repeat` over visible rows with `aria-level`) is allowed by the WAI-ARIA pattern when `aria-level`, `aria-setsize`, `aria-posinset` are set on each item. Use flat; it keeps the existing `treeRows` approach and makes the 500-row diff cheap.
- `aria-expanded` only on rows with children (never `"false"` on leaves). `aria-selected` on every row (`"false"` explicit), since single-select trees with explicit selection need it.
- Roving tabindex: the tabindex=0 row is the focused row; on first entry it is the selected row, else the first row. After a refresh the tabindex=0 row must still exist (see §3.1 rule 2).
- Hidden-by-search rows use the `hidden` attribute (removed from a11y tree), not `display` tricks on children only.
- `<mark>` inside a name does not change the accessible name.
- Live region: the one polite region from the panel shell. Messages from this feature: "Tree updated, N components.", "Selected component was detached.", "N components match." (after search debounce). Errors use `role=alert` in place.
- Badges are text, not colour-only. The dot fallback at narrow width keeps the text in `aria-label`.
- Contrast: names use syntax tokens that already pass on `--bg`; badges use `--text-muted` at 11px (`--size-code`), never smaller. Never `--text-faint` for readable text until it is fixed by the shell change.
- Selected + focused row: background `--bg-selected` + 2px `--accent` outline; both visible in forced-colors mode via `outline` (backgrounds are dropped there). Add `@media (forced-colors: active) { [aria-selected=true] { outline: 1px solid Highlight; } }`.

## 6. Design constraints (implementation checklist)

Tokens (from `tokens.css`, no literals):
- Rows: `height: var(--row)`, `font: var(--size-code) var(--font-code)`.
- Backgrounds: `--bg` (pane), `--bg-toolbar` (pane toolbar), `--bg-hover`, `--bg-selected` (selected row, search `<mark>`, change flash), `--bg-inset` (stale header).
- Text: `--text`, `--text-muted` (badges, counts, detached title), `--syntax-tag` / `--syntax-attr` (names by kind), `--danger` (edit error), `--accent` (focus ring, progress bar only).
- Lines: `--divider` (toolbar bottom, stale header bottom), `--radius` for the search field only.
- No new tokens. If `--warn` gets added by another change, the stale icon may use it; not required.

Components:
- **New:** `src/sidebar/components/tree-view.{ts,html}` — generic over `{ id, label, level, hasChildren, badges[] }` rows; owns roving tabindex, keyboard, type-ahead, expanded `Set`, filter. Emits `select(id)`, `focus(id)` (for overlay later). No hook calls inside. Template logic via getters (CLAUDE.md).
- **Reuse:** `property-list` for all inspector values (add: focusable rows, Enter/F2 to edit, `flash(name)` method or a `changed` bindable set for the 600ms cue, hold-while-editing). `inspector-view`, `split-pane`, `state-notice` from the shell. Existing `.disclosure`, `.node-kind`, `.empty`, `.notice`, `.notice-error` CSS.
- **Do not:** fork the tree for the sidebar; add a spinner; put the tree inside an `inspector-view` section; reuse today's `onTreeKeydown`/`treeRows` code in `sidebar-app` (it is being removed from the sidebar by the shell change — move what is useful into `tree-view`).

Timings: search debounce 150ms; tree re-snapshot debounce 100ms; type-ahead reset 500ms; change flash 600ms; loading notice delay 300ms; property live latency budget 500ms (e2e).

## 7. Test hooks (for the spec / e2e author)

Stable selectors, no screenshots:
- `[role=tree][aria-label=Components]`, rows `[role=treeitem]`, id `tree-<componentId>`.
- `[role=treeitem][tabindex="0"]` count === 1 after: load, refresh, sibling insertion ("Add User"), `if` toggle, search, clear.
- Fixture expectations: containerless CE row has parent row of its declaring CE; `if`/`repeat` rows exist with CE children under them; shadow-DOM CE row has `#shadow` in its accessible name and the right parent.
- Stale: select the CE inside the `if`, toggle the `if` off → `text=Component was detached` visible, `Select parent` focuses/selects the parent.
- Live: select `counter`, click `.increment-btn` → inspector `count` value text changes within 500ms; edit `count` via Enter → type → Enter → page text changes.
- Search: type "user" → non-matching rows `hidden`, ancestors visible, `mark` present; Ctrl+F from a tree row focuses the input.
- Sidebar: search input has `role=combobox`; after ArrowDown `aria-activedescendant` equals the id of an element with `role=option`.
- Keyboard: Down/Up/Right/Left/Home/End/type-ahead each asserted via `document.activeElement.id`.

Manual checklist (real DevTools on the fixture app; the DevTools-to-page wiring cannot run in Playwright):
- [ ] Select the first `counter` in the Components tab and click its `+` button on the page: the inspector's `value` updates within 500 ms without pressing refresh.
- [ ] Edit `value` in the inspector (Enter, type, Enter): the counter on the page shows the new number.
- [ ] Click "Toggle Panel" on the page: the `toggled-panel` row under `if` disappears, and reappears on the next click.
- [ ] Select the same `counter` in the Elements panel: the Elements sidebar inspector also updates live when `+` is clicked.
- [ ] Open DevTools on a second tab with the fixture: clicking `+` in the first tab changes nothing in the second tab's DevTools.
- [ ] With the Aurelia panel and the Elements sidebar both open, switch away from the Aurelia panel: the sidebar keeps updating live.

## 8. Open questions

1. Should arrow-focus also select after a short idle (e.g. 300ms) like the Elements panel? Proposal: no for now; revisit with the overlay change, which gives focus a visible effect on the page.
2. Template controllers as rows can make big `repeat`s noisy. If feedback says so, add the "Show template controllers" setting (default on) in a follow-up.
3. v1: tree comes from the adapter (architecture §7); v1 nodes have no `tc`/`containerless`/`#shadow` badges and edit falls back to the poll; inspector shows "Live updates unavailable" line. Confirm with Architect that no further v1 copy is needed.
