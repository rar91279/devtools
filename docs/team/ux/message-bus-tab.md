# UX spec: Messaging tab (`message-bus-tab`)

Owner: UI/UX. Status: input for the `message-bus-tab` OpenSpec change. Binding together with `../design-constraints.md` (DC), `aurelia-panel-shell.md` (SHELL), `services-tab.md` (SVC) and `router-tab.md`. Where this file is silent, DC wins.
Scope and data: `../message-bus-analysis.md` (MB, the PO decision) and the spike, `../aurelia-capabilities.md` §14 (CAP). Angular equivalent: none. Closest reference in this repo: the Services tab (a tree of groups, a detail pane with actions).
Scope: Aurelia panel only, Aurelia 2 only (DC §2: global features never appear in the Elements sidebar).

---

## 1. Acceptance -> UX decision map

| # | Acceptance (MB §4, CAP §14) | Where specified |
|---|---|---|
| U1 | Tab "Messaging" in the panel `role=tablist` | §2 |
| U2 | Event aggregator: one row per channel and per message type, sorted by name, with a subscriber count; subscribers listed by name or `anonymous`; Open in Sources | §2.1, §3.2, §3.3 |
| U3 | Framework channels (`au:`, `i18n:`) grouped, behind "Show framework channels" | §2.1, §3.1 |
| U4 | Empty channels show dimmed "0 subscribers" | §2.2 |
| U5 | Router subscribers cannot be named or opened (CAP §14.4) | §2.3 |
| U6 | Signals: one row per name with a listener count; listeners show kind, expression and owning component (link that selects it in Components); Dispatch | §2.1, §3.2, §3.4 |
| U7 | `ISignaler` absent until the first signal binding (CAP §14.5): "no signals" state, not an error | §4.2 |
| U8 | Snapshot: loads on tab show, Refresh, page navigation | §3.6 |
| U9 | Filter box narrows channel and signal names | §3.1 |
| U10 | Leak hint counts only growth on a repeated round trip (CAP §14.4) | §2.2, §3.6 |
| U11 | Counts first, listener rows only for the selected row | §3.2 |
| U12 | Timeline BUS row "Show listeners" opens this tab filtered to the channel | §3.5 |
| U13 | Aurelia 1: "Aurelia 2 only" notice, no throwing eval | §4.5 |

---

## 2. Anatomy

Same shell as Services and Router: `<split-pane storage-key="messaging">`. Start = one `<tree-view>` of names with counts. End = the detail of the selected name, with its subscriber list and the actions. Subscribers are **not** children in the start tree: that keeps the tree to counts only (U11) and gives the actions a place, since `<tree-view>` rows have no inline buttons.

### 2.1 Wide (pane >= 720px), `refresh` selected

```
+-------------------------------------------------------------------------------------------------+
|[Au] Components  Timeline  Router  Services  Store  Messaging          v2.1.0  [pick][hl][gear]  | tab bar 26px
|                                                    =========                                    |
+--------------------------------------------+-+--------------------------------------------------+
| [Framework ✓]                         [⟳]  | | refresh                     signal · 3 listeners |  A toolbar | E detail header
| [ Filter channels and signals...      ]    | | [Dispatch]  [Open in Sources] [Select component] |  B filter  | F actions
+--------------------------------------------+ +--------------------------------------------------+
| v Channels                             3   |:| ${tick() & signal:'refresh'}   text   <clock>    |  G listener list
|     counter:changed                1       |:| t ${msg & signal:'refresh'}    interp <clock>    |    (tree-view, flat)
|     user:saved                     2  +1   |:| debounce/throttle flush        flush             |
|     wizard:step                    0       |:|                                                  |
| v Message types                        1   |:|                                                  |
|     class CounterChanged           1       |:|                                                  |
| > Framework channels                   5   |:|                                                  |
| v Signals                              2   |:|                                                  |
|     locale                         1       |:|                                                  |
|     refresh                        3       |:|                                                  |
+--------------------------------------------+-+--------------------------------------------------+
  C: names tree (tree-view)                      default split 40% / 60%
```

| Zone | Content | Reuse |
|---|---|---|
| A Toolbar | `Framework` chip (`aria-pressed`, label "Show framework channels") and Refresh `[⟳]` | Services chip + refresh button markup and CSS |
| B Filter | Substring, case-insensitive, on names only; 150 ms debounce | `tree-view` `filter` bindable (in-place filter, `<mark>`, ancestors kept) |
| C Names tree | Level 1 groups: Channels, Message types, Framework channels, Signals. Level 2: one row per name. A group with no rows is not rendered | `tree-view` |
| E Detail header | Name in `--font-code`, kind word and count on one muted line | `.pane-toolbar` like the Services detail header |
| F Actions | Text buttons acting on the selected listener (or the signal) | `text-btn` |
| G Listener list | One flat `tree-view` (`label="Subscribers"` / `"Listeners"`), one row per subscriber | `tree-view` |

Several apps on the page: one extra top level per app, `App 1`, `App 2` (same rule as SVC §3.1 "Root container (app 2)"), with the four groups below each. One app: no app level. This replaces the "app selector" of MB §4 with the pattern the Services tab already uses; no new control.

### 2.2 Row anatomy (names tree)

```
|     user:saved ......................... 2  +1 |
      ^ name, --font-code, ellipsis, full name in title
                                           ^ count badge (count: true, never matched by the filter)
                                               ^ growth badge, only when the count rose since the previous snapshot
```

- Label: the channel string, `class <type.name>` for a message type (CAP §14.2: the name may be minified; badge `title` "Class name in this build (may be minified)"), the signal name.
- Count: `TreeBadge { text: '2', word: '2 subscribers', count: true }` (`listeners` for signals).
- **0 subscribers** (U4): row label and count in `--text-muted` via a `className` on the row badge and the label (`.is-empty`), word "0 subscribers, disposed". Not `--text-faint` (DC §3 contrast).
- **Growth badge** (U10): `+N` in `--text-muted`, word "N more than the previous snapshot", `title` "More subscribers than at the previous refresh. Growth on the first visit to a route is normal; growth on every repeated visit suggests a subscription that is never disposed." No colour, no warning icon: one growth is not a leak (CAP §14.4), and only the user knows whether this was a repeated round trip. Compared against the previous snapshot of the same app, kept in the tab view-model only (not persisted). Cleared on page reload.

### 2.3 Detail: channel selected (`user:saved`)

```
| user:saved                         channel · 2 subscribers |
| [Open in Sources]  [Log to console]                        |
+------------------------------------------------------------+
| onUserSaved                                                |
| anonymous                                                  |
```

- Rows: `fn.name` with a leading `bound ` stripped into a badge `bound`, else `anonymous`. Order as the hook returns it (subscription order), so a refresh does not reshuffle.
- Message type: same layout, header "class CounterChanged · message type · 1 subscriber".
- **Router channels** (`au:router:*`, U5): no subscriber rows. The list area shows `.empty.small` "6 subscribers through the router's event wrapper. They cannot be named, and Open in Sources would show router code." The action buttons are not rendered. Rule in the hook, not the UI: the snapshot marks a channel `opaque: true`; the UI only reads the flag.
- `i18n:locale:changed`: normal rows (its subscribers call `ea.subscribe` directly).

### 2.4 Detail: signal selected

As in §2.1. Listener row: expression (unparsed `ast`, the Template section renderer), kind badge, owner badge.

| Listener | Label | Kind badge (`word`) | Owner badge |
|---|---|---|---|
| `& signal` on text | `${tick() & signal:'refresh'}` | `text` (text binding) | `<clock>` |
| `& signal` in an attribute interpolation | the part expression | `interp` (interpolation part) | `<clock>` |
| value converter with `signals` | `${msg \| probeLocale}` | `vc` (value converter) | `<clock>` |
| debounce/throttle `signals` | `debounce/throttle flush` | `flush` | none |
| owner not found | the expression | as above | none, `title` "Owning component not found" |

The owner badge text is the component name in `--syntax-tag`; the row's `highlightId` is the owner's `aui-N`, so hover and focus outline it on the page (DC §5, `highlight-source`).

### 2.5 Narrow

Below 720px the split stacks (`split-pane` does this). Below 400px (container query on `.messaging-tab`, never a viewport query):

```
+--------------------------------------+
| [Fw ✓] [Filter...           ] [⟳]    |  one toolbar row; chip text "Fw", full label in aria-label/title
| v Channels                         3 |
|     counter:changed              1   |
|     user:saved               2  +1   |
| v Signals                          2 |
|     refresh                      3   |
+============= splitter ===============+
| refresh            signal · 3        |
| [Dispatch] [⋯]                       |  Open in Sources / Select component / Log fold into ⋯ (Dispatch stays)
| ${tick() & signal:'refresh'}  <clock>|  kind badge hidden; it stays in aria-label
+--------------------------------------+
```

No horizontal scroll; names and expressions ellipsize with the full text in `title`.

---

## 3. Interaction details

### 3.1 Names tree
- Single click (or Enter/Space) selects a name and loads its listeners into the detail. It never navigates or dispatches (lesson 3).
- Double click / Alt+Enter on a name moves focus to the first listener row (keyboard parity for "go into the detail"). On a group row: nothing.
- Default expansion: Channels, Message types and Signals expanded; Framework channels collapsed (the group id is stable, so a user's toggle wins afterwards, `TreeItem.collapsed`).
- **Framework chip** (U3): pressed by default, so the group exists and `au:router:*` is findable; unpressing removes the group. Persisted in `au-devtools.messaging.framework` (try/catch, default `true`, SHELL §10 helper). The analysis wording "hidden behind a toggle, on by default" is read as "toggle on = shown"; see §8 Q1.
- Filter (U9): matches names only, including inside the framework group; matched groups auto-show their rows. Escape clears, second Escape blurs to the tree. Not persisted. "No channels or signals match "foo"." `.empty` when nothing matches. Announced once after the debounce: "3 names match".
- Selection key: `<appIndex>:<group>:<name>`. Kept across refresh; if the name is gone, the detail shows "user:saved is no longer subscribed." `.empty.small` (an empty channel stays as `[]`, CAP §14.1, so this mostly happens with message types and signals).

### 3.2 Listener list (U11)
- Loaded on selection only: `getMessagingListeners(appIndex, group, name)`. The tree snapshot carries counts only.
- Single click selects a row; the actions in F act on it. With no row selected the buttons are disabled with `title` "Select a subscriber". Dispatch does not need a row.
- Double click / Alt+Enter = the row's primary action: Open in Sources for a channel or type subscriber, Select component for a signal listener with an owner. Flush rows have no primary action and no `aria-keyshortcuts`.
- Large lists: `tree-view` virtualisation above ~500 rows (DC §7) is the only answer; no paging UI.

### 3.3 Open in Sources / Log
- Open in Sources: `inspect(fn)` through `inspectedWindow.eval`, the same eval shape as `getRouteSource` in `sidebar-debug-host.ts`. Works only in a real DevTools session; in the panel bridge the button reports "Open in Sources needs DevTools" in the live region.
- `subscribeOnce` subscribers are Aurelia's wrapper, indistinguishable from an `anonymous` subscriber (CAP §14.3). Open in Sources shows the wrapper. Accepted, no label.
- Log to console (Alt+L, console-references): logs the function, or the binding object for a signal listener, with the `console-references` prefix. Live region "Logged onUserSaved".

### 3.4 Select component / Dispatch
- Select component (Alt+C, same key as Router's "Select in Components"): switches to Components, selects the owner by `aui-N`, focuses its tree row (SVC §3.5 path). Disabled for flush rows and unowned rows, with the reason as `title`.
- Dispatch: `signaler.dispatchSignal(name)`. Button `title` "Dispatch the refresh signal in the page"; live region "Dispatched refresh". The page updates one task later (CAP §14.5); the UI does not wait for or check it. No confirmation: a signal only re-evaluates bindings. No shortcut (§5), so a stray key never runs page code.

### 3.5 From the Timeline (U12)
- A BUS row's detail gets a text link "Show listeners" next to the subscriber count. It switches to Messaging, sets the filter to the exact channel (or the message class label), selects that row, and focuses the names tree. If the channel is not in the snapshot, the filter still applies and the list shows the no-match line.

### 3.6 Freshness (U8, U10)
- Snapshot pulls: on first tab show, on Refresh, after a hard page navigation, and while the tab is visible after each router `navigation-end` (coalesced, 250 ms; reuse the Router tab's event source). No polling, nothing while the tab or panel is hidden (ARCH §6). Without the router-event refresh the user would have to press Refresh after every round trip to see growth.
- The growth badge compares with the previous snapshot. The `title` text in §2.2 is the help text CAP §14.4 asks for; the same sentence goes into the user guide.
- The selected name's listener list reloads with each snapshot.

---

## 4. States

All through `<state-notice>` and `.empty`, as in the other tabs. Copy final unless the PO changes it.

### 4.1 Default
§2.1.

### 4.2 Empty (per group, U7)
```
| v Channels                        0 |
|     No channels. Nothing has called ea.subscribe yet.              |
| v Signals                         0 |
|     No signals. ISignaler is created by the first & signal binding.|
```
- No `IEventAggregator` in the root container: the Channels group shows "No event aggregator. Nothing in this app has resolved IEventAggregator." Message types is then not rendered.
- No `ISignaler` (CAP §14.5): the Signals line above. Never an error.
- Both empty: both lines; the detail shows nothing. Detail with no name selected: `.empty` "Select a channel or signal to see who is listening."
- The empty lines are rows outside `tree-view` (`.empty.small` under the group), so the groups stay visible and the user learns both sections exist.

### 4.3 Loading
- First load: "Loading messaging..." `.empty` with `aria-live="polite"` after 300 ms, like Router.
- Refresh: keep the old tree and list at `opacity: .6`, `busy` on `tree-view` (`aria-busy`), 2px `--accent` bar at the top of the start pane, static under reduced motion. No spinners in rows. Chip and filter stay usable.

### 4.4 Error
```
| ! Could not read the event aggregator         |:| ! Could not read listeners of refresh  |
|   TypeError: e.eventLookup is undefined       |:|   [Retry]                              |
|   [Retry]                                     |:|                                        |
```
Per zone (snapshot, listener list) `<state-notice state="error" retry-label="messaging" | "listeners">`, `role=alert` on first appearance; the other zone keeps its last good content. A field that is missing (MB risk: `@internal` fields) is a per-group "Not available in this Aurelia version." `.empty.small`, not an error.

### 4.5 Aurelia 1 (U13)
Full-tab `.notice`, same as SVC §4.5: title "Not supported in this version", text "The Messaging tab supports Aurelia 2." Decided from the app version before any messaging eval. Toolbar, filter and split are not rendered.

### 4.6 Stale
Not needed beyond §3.1: the data is a snapshot, and a vanished name has its own line. An owner badge whose component was detached keeps its text; Select component then reports "Component was detached" in the live region and does nothing.

---

## 5. Keyboard

Handled like Router/Services: one `window` keydown listener on the tab that returns early when the tab is `[hidden]` or not ready, so the keys work with focus anywhere in the visible tab (lesson 2), including the tab bar. Letters match on `event.code`.

| Key | Action | Scope |
|---|---|---|
| Ctrl/Cmd+F | Focus the filter | Messaging tab |
| Escape (filter) | Clear, then blur to the tree | filter |
| Alt+O | Open the selected subscriber in Sources | Messaging tab, a channel/type subscriber selected |
| Alt+C | Select the selected listener's component in Components | Messaging tab, an owned signal listener selected |
| Alt+L | Log the selected subscriber or listener to the console | Messaging tab, a row selected |
| Alt+Enter / double click | Open: focus the detail (names tree); primary action (listener list) | the focused `tree-view` |
| Arrows, Home/End, type-ahead, Enter/Space | `tree-view` navigation and selection | both trees |
| F6 / splitter keys | Pane focus and resize | SHELL §8 |

When the precondition is not met (no row selected, flush row, router channel) the key does nothing, does not `preventDefault`, and the live region stays silent.

Clash check:
- Ours: Alt+P/H/U are shell-wide and stay untouched (no `KeyP/H/U` here). Alt+E/O/S/L in the inspector, Alt+O/C in Router: same meanings here, and each handler is gated on its own tab not being hidden, so only one fires. Ctrl+[ / Ctrl+] (tabs) unchanged. Ctrl/Cmd+E and Ctrl+L belong to the Timeline handler only; here they are not handled and not prevented. Ctrl+K, Shift+R (Store), W/B (property rows), 1-4 (Timeline) are scoped elsewhere.
- Chrome / DevTools: Alt+O, Alt+C and Alt+L are not Chrome accelerators (Chrome uses Alt+F/Alt+E menu, Alt+D omnibox, Alt+Home, Alt+Left/Right). Ctrl+Shift+C (element picker) and Ctrl+Shift+P (command menu) are not used. Ctrl+F is prevented only when the tab handles it, as in the other tabs.
- Rejected: Alt+D for Dispatch (omnibox focus on Windows/Linux), Alt+R for Refresh (kept free for the reactivity graph step 2, see `reactivity-graph.md` §4), plain letters on rows (they collide with type-ahead). Dispatch and Refresh are reachable with Tab + Enter.

Keyboard path for e2e: Ctrl+[/] to Messaging -> Ctrl+F -> type `refresh` -> Escape twice (filter cleared, focus on tree) -> Down to `refresh` -> Enter (detail loads) -> Alt+Enter (focus on first listener) -> Alt+C -> Components tab active, owner row focused.

---

## 6. Accessibility

- Tab: `role=tab` "Messaging" in the existing `tab-bar`; panel `role=tabpanel`.
- Names tree `tree-view label="Channels and signals"`; listener list `label="Subscribers of user:saved"` / `"Listeners of refresh"` (getter on the view-model).
- Accessible names carry what colour shows: "user:saved, 2 subscribers, 1 more than the previous snapshot"; "wizard:step, 0 subscribers, disposed"; "${tick() & signal:'refresh'}, text binding, owned by clock". Built from badge `word`s, which `tree-view` already joins into `aria-label`.
- Listener rows with a primary action carry `aria-keyshortcuts="Alt+Enter"` and the matching `title` ("Double-click or Alt+Enter to open in Sources" / "...to select the component").
- Buttons: `aria-label` with the target ("Open onUserSaved in Sources", "Dispatch signal refresh"), `aria-keyshortcuts` where §5 assigns one; disabled buttons keep the reason in `title`. Framework chip `aria-pressed`.
- Live region: the panel's one polite region (SHELL §7) for refresh results ("Messaging updated, 4 channels, 2 signals", throttled to one per 2 s), filter counts, Dispatch, Log and failures of Open/Select. Errors `role=alert` via `<state-notice>`.
- Contrast: muted text and badges use `--text-muted` (AA), never `--text-faint`.

---

## 7. Design constraints (implementation checklist)

- **Reuse, no new shared components**: `split-pane`, `tree-view` (both lists), `state-notice`, Services chip/refresh/filter markup, `text-btn`, `highlight-source` through `TreeItem.highlightId`, the Template section's expression renderer for listener labels, the console-references log path, the Router tab's `inspect()` eval shape and navigation events. Do not use `property-list`: there are no values to show or edit.
- New files: `src/panel/tabs/messaging-tab.{ts,html,css}`, registered in `src/panel/main.ts` and in `PANEL_TABS` (`id: 'messaging'`, label "Messaging", last). Nothing in `src/sidebar/main.ts`.
- **No new tokens.** Colours from `tokens.css` only: `--text-muted` for empty rows, counts and growth; `--syntax-tag` for the owner badge; `--accent` only for selection, focus and the busy bar. Row height `--row`, code font for names and expressions.
- Container queries on `.messaging-tab` for §2.5; no viewport media queries. Light and dark via tokens, no per-theme CSS.
- Template logic in getters (CLAUDE.md): `treeItems`, `selectedTitle`, `selectedSummary`, `listLabel`, `canOpenSource`, `canSelectComponent`, `canDispatch`, `actionReason`, `isOpaque`, `emptyMessages`.
- Ids stable and free of minified names where possible: groups `<app>:channels|types|framework|signals`, names `<group>:<name>`, listener rows `<name>:<index>` (a list reload replaces them; selection falls back to none).
- Hook contract (Architect decides the shape): `getMessagingSnapshot()` -> per app `{ ea: { channels: {name, count, framework, opaque}[], types: {name, count}[] } | null | {error}, signals: {name, count}[] | null | {error} }`; `getMessagingListeners(app, group, name)` -> `{ label, bound?, kind?, expression?, ownerId?, ownerName? }[]`; `openMessagingSource(...)` and `dispatchSignal(app, name)`. The UI never classifies framework or opaque channels.

## 8. Tests that encode the requirement

- Unit (UI, `createFixture`): a snapshot with an empty channel renders the row with "0 subscribers" and the muted class; Framework chip off removes the `au:router:*` rows; the filter hides non-matching names; a null signaler renders the "No signals" line, not a `state-notice`; single click on a name loads listeners and does not dispatch; double click on a listener calls Select component; a second snapshot with a higher count shows `+1`.
- Hook e2e (production fixture, `bun run build:prod`): see MB §4. Counts asserted after a **repeated** round trip, not the first visit (CAP §14.4).
- Panel e2e (`panel-bridge`): both groups render; Framework toggle hides `au:router:navigation-end`; filter narrows; Dispatch on `refresh` updates the page text, asserted with `expect.poll`/`toHaveText` (CAP §14.5); the §5 keyboard path ends with the owner row focused in Components; Alt+C with focus on the tab bar still works (lesson 2).
- Real DevTools e2e (`store-devtools.spec.ts` pattern): Open in Sources on `counter:changed`'s subscriber opens Sources; the Timeline BUS row's "Show listeners" lands on Messaging with the channel selected.
- Aurelia 1 page: the notice shows and no messaging eval runs.

## 9. Open questions

1. Framework chip default: this spec shows the framework group by default (collapsed). If the PO meant "hidden by default", flip the default to off; nothing else changes.
2. Growth badge: keep it (cheap, view-model only, the main leak signal) or drop it and leave leak spotting to reading counts? Proposal: keep.
3. Child-container event aggregators (MB risk, CAP §14.6): not shown. Should the Channels group say "Root container only" in its `title`? Proposal: yes, one `title`, no UI.
