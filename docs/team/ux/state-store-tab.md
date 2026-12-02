# UX spec: `state-store-tab` (Store tab, Pinia equivalent)

Owner: UI/UX. Status: input for the OpenSpec change `state-store-tab`. Binding together with `../design-constraints.md` (DC) and `../architecture.md` (ARCH).
Vue reference: Pinia tab (store list, state tree, action timeline, time travel). We copy the shape, not the chrome.

Acceptance (roadmap §7), mapped to this spec:

| Acceptance | Where in this spec |
|---|---|
| Lists stores (at least `default`), state as expandable tree, each action logged with resulting state + timestamp | §2.1, §3.1, §3.2 |
| "Jump to state" on an earlier action restores it in the page (shim `JUMP_TO_STATE`); "Reset" restores initial state | §3.3 |
| Shim chains to a real `__REDUX_DEVTOOLS_EXTENSION__` (unit test with a fake) | Not a UI concern; §3.6 only covers what the UI shows |
| No store: empty state | §2.2 |

Scope cut (named, not built): state editing, dispatching custom actions, action diff view, export/import, action filter/search, persisted log across reloads, store-v1 UI (roadmap defers it). Each is a later change; the layout leaves room (§5).

---

## 1. Placement and layout

Panel only (DC §2: global features never in the Elements sidebar). Same shell split as every tab (DC §2.3): **left = store picker + action log**, **right = state of the selected entry**.

Why actions on the left: the log is the "tree" of this tab (the list you navigate), the state is the "inspector" (the detail). Same mental model as Components and Timeline, same `split-pane`, same keyboard.

Data: one pull `getStoreSnapshot(name)` on tab show, then `store-action` push events (`HookEvent<StoreActionRecord>`) append rows. Commands: `storeJumpTo(name, index)`, `storeReset(name)` (ARCH §4.1).

Log index 0 is a synthetic **"@init"** row holding the initial state (from the shim's `init(initialState)`). It is what Reset returns to, and it gives "Jump to @init" for free. Each later row is one dispatched action.

---

## 2. Mockups

### 2.1 Default (wide, >= 720px)

```
+----------------------------------------------------------------------------------------+
| [Au] Components  Timeline  Router  Store_____               v2.x  [pick][hl][gear]      | tab bar 26px
+------------------------------------+-+-------------------------------------------------+
| Store [default      v] [Reset][clr]| | State after #2 setFilter         [Jump to state]|  pane toolbars 26px
+------------------------------------+ +-------------------------------------------------+
|  #  action              time       |:| v todos: Array(2)                                |
|  0  @init               12:01:02.9 |:|   v 0: {…}                                       |
|  1  addTodo             12:01:05.1 |:|       id: 1                                      |
|> 2  setFilter           12:01:07.4 |:|       text: "Buy milk"                           |
|  3  addTodo         *   12:01:09.0 |:|       done: false                                |
|                                    |:|   > 1: {…}                                       |
|                                    |:|   filter: "open"                                 |
|                                    |:| > Action payload                                 |
|                                    |:|     type: "setFilter"                            |
|                                    |:|     value: "open"                                |
+------------------------------------+-+-------------------------------------------------+
| 4 actions · showing state after #2 · page is at #2  (polite live region, visually small)|
+----------------------------------------------------------------------------------------+
```

- `>` = selected row (`--bg-selected`). `*` = **current** row: the state the page holds now. After a jump the current marker moves to the jumped-to row; rows after it are **dimmed** (`--text-muted`), not removed, so the user can jump forward again (Redux DevTools behaviour).
- Right pane header: "State after #N <action>" when a row is selected, "Current state" when the current row is selected or nothing is. "Jump to state" is shown only when selected row != current row.
- Right pane body: two collapsible sections reusing the inspector section pattern: **State** (open by default, no header row when it is the only section, i.e. for `@init`) and **Action payload** (collapsed by default, hidden for `@init`).
- Store select is a native `<select>`; with exactly one store it renders as plain text "Store: default" (no pointless control).
- Toolbar buttons: **Reset** (text button, restores `@init` in the page), **Clear log** (icon, trash, clears the UI log only, keeps current state as the new `@init`-like baseline row labelled "@cleared"). Clear never touches the page.

### 2.2 Empty (no store)

```
+----------------------------------------------------------------------------------------+
| [Au] Components  Timeline  Router  Store_____                                          |
+----------------------------------------------------------------------------------------+
|                                                                                        |
|   No store found                                                                       |
|   This page does not use @aurelia/state. Register StateDefaultConfiguration to see     |
|   its state and actions here.                                                          |
|                                                                                        |
+----------------------------------------------------------------------------------------+
```

- `StoreSnapshot.status === 'none'`: no split pane at all, single `.notice` (title + one line), DC §7 "Empty".
- Store present but no actions yet: normal split; log has only `@init`, below it `.empty.small` "No actions yet. Dispatch an action in the page."
- Aurelia v1: `.empty.small` "Not supported in this version" (ARCH §7), not the "No store found" copy.
- Store registered with `devToolsOptions.disable`: `.notice` "Store found, but its DevTools connection is disabled (devToolsOptions.disable)." Only if the hook can tell; otherwise falls under "No store found" (open question §7).

### 2.3 Loading

```
+------------------------------------+-+-------------------------------------------------+
|====== 2px --accent progress =======| |                                                 |
| Store [default      v] [Reset][clr]| | State after #2 setFilter         [Jump to state]|
+------------------------------------+ +-------------------------------------------------+
|  0  @init               12:01:02.9 |:| (previous content, opacity .6)                   |
|  1  addTodo             12:01:05.1 |:|                                                  |
```

- First load (nothing to keep): DC §7 "Detecting"-style `.notice` "Loading store..." shown only after 300 ms.
- Refresh / store switch / jump in flight: keep old content at 60% opacity + 2px top bar in `--accent` (DC §7). No spinners in rows.
- While a jump or reset is in flight, "Jump to state" and "Reset" are `disabled` + `aria-busy="true"` on the tab panel. Re-enabled when the following `store-action`/snapshot arrives or after 2 s timeout (then error, §2.4).

### 2.4 Error

```
+------------------------------------+-+-------------------------------------------------+
| Store [default      v] [Reset][clr]| | State after #2 setFilter         [Jump to state]|
+------------------------------------+ +-------------------------------------------------+
|  0  @init               12:01:02.9 |:| ! Could not jump to #2                           |
|  1  addTodo             12:01:05.1 |:|   The store did not accept the state.  [Retry]   |
|> 2  setFilter           12:01:07.4 |:| v todos: Array(2) ...                            |
```

- Hook returned `{ error }`: inline `.notice.notice-error` at the top of the affected pane, `role="alert"`, with message + **Retry** (DC §7). Snapshot errors go in the left pane; jump/reset errors in the right pane. Content stays visible below.
- Dropped events (`seq` gap or `dropped > 0`, ARCH §5): one `.empty.small` row at the gap in the log: "N actions not recorded". Jump on rows before a gap still works (we hold their state).
- Unserialisable state (sanitizer replaced values): show the sanitizer's placeholder value as-is; no error.

### 2.5 Narrow (panel < 720px: stacked; < 400px: compact)

```
+--------------------------------------------+
| [Au] Components Timeline Router Store [⋯]  |
+--------------------------------------------+
| Store [default v]          [Reset][clr]    |
|  0  @init                  12:01:02.9      |
|> 2  setFilter              12:01:07.4      |  log: 40% height, min 96px
|  3  addTodo            *   12:01:09.0      |
+================= splitter ==================+
| After #2 setFilter               [Jump]    |
| v todos: Array(2)                          |
|   filter: "open"                           |
+--------------------------------------------+
```

- < 720px: split becomes horizontal (DC §2.2), same `split-pane`.
- < 400px (container query on the tab, DC §8): `#` column hides (index moves into the row `title`), time shows `mm:ss.s`, "Jump to state" label shortens to "Jump" (keeps `aria-label="Jump to state after #2 setFilter"`), Reset and Clear move into the pane overflow menu `[⋯]`.
- Action names ellipsize with full name in `title`. No horizontal page scroll; deep state trees scroll horizontally inside the state pane only.

---

## 3. Interaction details

### 3.1 Store picker
- Default selection: `default` if present, else first store. Remembered per page origin in `localStorage` (`au-devtools.store.selected`), try/catch, fall back to default.
- Switching store: loading pattern §2.3, log and state replaced, selection reset to the current row.
- A store that disappears (page navigated): stale header note "Store is no longer available" + "Show stores" (DC §7 Stale); log kept read-only, Jump/Reset disabled.

### 3.2 Action log
- Columns: index (`#`, tabular numbers), action label, time (`HH:MM:SS.s`, local; full ISO + delta since previous action in `title`).
- Action label: `action.type` if the action is an object with a string `type`, else `action.name`, else the string action itself, else `formatValue(action)`. Shortcut: label rule is a heuristic, upgrade when stores with custom action shapes show `{…}` labels.
- New actions append at the bottom. **Auto-follow**: if the current row was selected (user is "at head"), selection moves to the new row; otherwise selection stays put and the log does not scroll. Same rule for scroll position: stick to bottom only when already at bottom.
- Buffer: same limit as timeline setting (default 500, ARCH §6). Oldest non-`@init` rows drop first; `@init` is never dropped.
- Single click selects (shows state on the right). Double click = Jump to state (power-user shortcut, same as Enter in §4; no confirmation since it is reversible by jumping back).

### 3.3 Time travel
- **Jump to state** (right pane header button, or Enter/double-click on a row): calls `storeJumpTo(store, index)`. On success the current marker `*` moves to that row, later rows dim, live region announces "Page state set to #2 setFilter". The page DOM updates (acceptance check reads it).
- **Reset**: calls `storeReset(store)`. Same as jumping to `@init`, but semantic name matches Redux DevTools and the acceptance text. No confirm dialog (reversible: the log is kept, user can jump to the last row again).
- **New dispatch while travelled back**: the page continues from the jumped-to state. Dimmed rows after the current marker stay visible but are separated by a divider row "Branch: later actions were on the previous timeline" in `--text-muted`; new rows append after the divider. Jump still works on them (we have their state).
- Never edit state in place in this change (`property-list` gets `editable=false`).

### 3.4 State tree
- Reuse **`property-list`** with `editable=false`, `copyable=true`. The state is plain sanitized JSON, so build `Property[]` locally with nested `expandedValue: { properties }` (pure helper `toProperties(value)` next to `format.ts`; no `debugId`, so `toggleExpand` never calls the host). Do not write a second tree renderer.
- Expansion state is kept per path (e.g. `todos.0`) across row selection, so stepping through actions shows the same branch open. Default: first level expanded.
- Large values: DC §7 (truncate with "show more"); arrays > 100 items show first 100 + "… N more".
- "Copy value" on any row (existing behaviour); toolbar `{}` "Copy state as JSON" for the whole tree is optional, not required by acceptance.

### 3.5 Live updates while hidden
- Streaming off when the panel is hidden (ARCH §5); on show, one `getStoreSnapshot` catches up. No timers while hidden.

### 3.6 Redux DevTools extension coexistence
- If a real Redux DevTools extension is also connected, our UI does not show it, but the right-pane footer shows `.empty.small` "Also connected to Redux DevTools" so the user knows jumps there affect this page too. Only if the hook exposes the flag cheaply; otherwise skip.

---

## 4. Keyboard shortcuts

Scope: focus inside the Store tab panel. No global shortcuts.

| Key | Where | Action |
|---|---|---|
| Up / Down | action log | Move selection (selection follows focus, state pane updates) |
| Home / End | action log | First (`@init`) / last action |
| PageUp / PageDown | action log | Move by visible page |
| Enter | action log row | Jump to state of the selected row |
| Shift+R | Store tab | Reset (no modifier conflict with DevTools; shown in Reset `title`) |
| Ctrl/Cmd+K | Store tab | Clear log (DevTools console convention) |
| F6 / Tab | Store tab | Move between store select, log, state pane, header buttons (normal tab order) |
| Left / Right, Home / End | state tree | property-list existing disclosure behaviour; full tree keys come with `tree-view` (DC §6) |
| Left / Right (or Up / Down when stacked) | splitter | Resize by 16px; Enter resets (DC §6) |
| Escape | any | Cancel in-flight error notice focus, return focus to the log |

---

## 5. Accessibility

- Tab panel: `role="tabpanel"` labelled by the Store tab (shell provides it).
- Action log: `role="listbox"` with `aria-label="Actions for store default"`, rows `role="option"`, `aria-selected`, **roving tabindex** (one tab stop; DC §6). Use `aria-activedescendant` only if the log gets virtualised. Each option's accessible name: "#2 setFilter, 12:01:07, current state" (the word "current" replaces the visual `*`; dimmed rows add "after current state").
- `*` current marker and dimming are never the only signal: name text above plus `aria-current="true"` on the current row.
- Store picker: native `<select>` with visible label "Store".
- Buttons: "Jump to state" and "Reset" are text buttons (no icon-only); Clear log is icon-only with `aria-label="Clear action log"` + `title`. Disabled during flight with `disabled` (not just styling).
- Live region: the shell's single polite region (DC §6) announces: "N actions" on load, "Page state set to #N <action>" after jump, "Store reset to initial state" after reset. New actions are **not** announced individually (too chatty); the count in the status line updates.
- Errors: `role="alert"` on the inline error notice; Retry gets focus only if the user triggered the failing action.
- Focus after Jump/Reset: stays on the invoking control (button or row). After Clear: focus moves to the log (the remaining baseline row).
- Contrast: dimmed rows use `--text-muted` (AA in both themes), never `--text-faint` or opacity on text. Loading dim (opacity .6) is a transient state only.
- Reduced motion: no animation anywhere; auto-scroll to the new row uses `scrollIntoView({ block: 'nearest' })` without `smooth`.

---

## 6. Design constraints (concrete)

### 6.1 Tokens (from `tokens.css`, no literals)

| Element | Token |
|---|---|
| Tab panel background | `--bg` |
| Pane toolbars, status line | `--bg-toolbar`, 1px `--divider` bottom/top, 26px height |
| Log row height, state row height | `--row` (20px) |
| Log row hover / active | `--bg-hover` / `--bg-active` |
| Selected row | `--bg-selected`, text `--text` |
| Current-row marker `*` and current row index | `--accent-text` |
| Rows after current (travelled back) | `--text-muted` |
| Branch divider row, "N actions not recorded" | `--divider-soft` line, `--text-muted` text, `.empty.small` |
| Index and time columns | `--font-code`, `--size-code`, `--text-muted`, `font-variant-numeric: tabular-nums` |
| Action label | `--font-code`, `--size-code`, `--syntax-name` |
| State values | existing `.type-*` classes from `property-list` (syntax tokens) |
| Primary button "Jump to state" | `--accent` background, `--on-accent` text, `--radius` |
| Secondary "Reset", icon buttons | toolbar button style already used by the sidebar toolbar |
| Progress bar | 2px `--accent` |
| Error notice | `.notice.notice-error` (`--danger` title) |
| Splitter | 1px `--divider`, 5px hit area (shared `split-pane`) |

No new tokens are needed. If a "branch" accent is ever wanted, add `--warn` for both themes per DC §3; not in this change.

### 6.2 Component reuse (build nothing twice)

| Need | Reuse |
|---|---|
| Layout | `split-pane` (from `aurelia-panel-shell`) |
| Tabs | `tab-bar` (shell) |
| State tree | `property-list` (`editable=false`, `copyable=true`) fed by a pure `toProperties(json)` helper; no host calls |
| Collapsible "State" / "Action payload" sections | the inspector section header pattern extracted into `inspector-view` (same markup/classes, `aria-expanded`) |
| Empty / loading / error / stale | `state-notice` (shell), `.notice`, `.empty`, `.empty.small`, `.notice-error` |
| Value formatting, labels | `formatValue`, `typeClass` in `src/sidebar/format.ts` |
| Action log list | plain `repeat.for` with listbox roles in `store-tab.html`; do **not** pull in `tree-view` (the log is flat). If the timeline tab ships a reusable flat list with roving tabindex, use that instead |
| Host access | only via `SidebarDebugHost` methods wrapping `getStoreSnapshot` / `storeJumpTo` / `storeReset` (ARCH §1.5) |

New files (UI only): `src/panel/tabs/store-tab.{ts,html}` and the `toProperties` helper with a unit test. Tab CSS goes in the panel CSS using tokens only.

### 6.3 Test hooks for e2e (no screenshots, DC §9)
- Log: `role=listbox` name "Actions for store default"; rows `role=option` with names as in §5.
- Buttons by role + name: "Jump to state", "Reset", "Clear action log".
- Empty: text "No store found".
- Both themes: assert `--bg-selected`/`--accent-text` resolve on the selected/current row by checking the class, not colours.

---

## 7. Open questions (for Architect / spec)

1. Can the hook tell "store exists but DevTools connection disabled" apart from "no store"? If not, the §2.2 variant is dropped.
2. `StoreActionRecord.state` per action: full state copies can exceed the 256 KB batch budget for big stores. UI assumes the hook keeps states and the UI may receive `state: undefined` for old rows; then the row shows "State not kept" and Jump is disabled for it. Confirm the cap.
3. `@init` row: does `getStoreSnapshot` return it as `actions[0]` or as a separate field? UI only needs index 0 to be the initial state.
4. Multiple stores: each store has its own shim connection; Reset/Jump are per store. Confirm `storeJumpTo(name, index)` addresses the log index the UI shows.
