# Design constraints: Aurelia DevTools UI

Owner: UI/UX. Status: binding for all UI work in the rebuild. Changes to this file need a note in the PR/change that touches UI.

Scope: the existing Elements sidebar (`src/sidebar/*`) and the new top-level **Aurelia** DevTools panel. Reference product: Vue DevTools (v7 / "next"): top-level panel, split pane (tree | inspector), feature tabs (Components, Timeline, Router, Pinia), hover highlight, search, settings.

---

## 1. Audit of the current sidebar

What existed before the rebuild (sidebar-app.html/.css/.ts, property-list). The "State today" column is that starting point, kept for the record; sections 2 to 10 are the rules now, and where they differ (hover highlight, settings, tree keyboard) they win.

| Area | State today | Verdict |
|---|---|---|
| Host | `chrome.devtools.panels.elements.createSidebarPane('Aurelia')` only | Keep, but too narrow for tree + timeline + router + store |
| Layout | Single column: sticky 26px toolbar, collapsible "Components" tree block, then the inspector as stacked collapsible sections | Tree and inspector compete for one scroll; tree pushes inspector off screen on big apps |
| Toolbar | picker, search (dropdown results), "follow Elements selection" toggle, version label | Good, DevTools-native density |
| Inspector sections | Bindables, Properties, Context, Controller, Custom attributes, Lifecycle, Computed, DI, Route, Slots, Template, Evaluate, Timeline | Timeline is global, but lives inside the per-component inspector: wrong level |
| Tokens | Neutral + syntax tokens on `:root`, `.dark`/`.light` classes from `chrome.devtools.panels.themeName`, `prefers-color-scheme` fallback | Good base. Dark block is duplicated (`:root.dark` and the media query); keep both in sync or generate one from the other |
| Density | 12px UI / 11px code, 20px rows, 2px radius | Matches DevTools. Keep |
| States | notices for invalidated / checking / not found / disabled; "select an element" empty; `.empty.small` per section | Good coverage. Missing: loading inside tree/inspector, stale-data, per-section error |
| Keyboard | Tree: Enter/Space select, ArrowLeft/Right collapse/expand. Search: Up/Down/Enter/Escape | Tree lacks ArrowUp/Down, Home/End, type-ahead; every `treeitem` has `tabindex=0` (one tab stop per node); `aria-expanded` missing on treeitems |
| A11y | `role=toolbar/tree/treeitem/listbox/option/alert`, `aria-pressed`, `aria-expanded` on sections, `:focus-visible` magenta outline, reduced-motion for recording dot | Solid. Search input should be `role=combobox` + `aria-controls` + `aria-activedescendant`; `--text-faint` (#80868b) is ~3.6:1 on white and ~4.4:1 on #202124: below AA for 11-12px text |
| Highlight | Only the picker adds a page CSS class outline (`.aurelia-picker-highlight`) | No hover-to-highlight from tree rows; class-based outline mutates page DOM/layout |
| Settings | `localStorage` for follow-selection and expanded sections | No settings UI |
| Narrow widths | `min-width:0` + ellipsis on names, `overflow-x:hidden` | OK down to ~240px; no layout switch |

---

## 2. Layout decision

Two surfaces, one codebase, one component library:

1. **Aurelia panel (new, primary)**: `chrome.devtools.panels.create('Aurelia', ...)`. Full feature set: Components, Timeline, Router, Store, (later) Settings.
2. **Elements sidebar (kept, secondary)**: inspector for `$0` only. No tabs, no tree split, no timeline. It is the "what is this element" quick view.

Rules:
- Both surfaces render the **same inspector component** (extract from `sidebar-app` into a custom element). No forked markup.
- Global features (Timeline, Router, Store) live only in the panel. Remove Timeline from the per-component inspector once the panel ships.
- Selection is shared: selecting in the panel tree reveals in Elements (`inspect()`), and Elements `$0` selects in the panel tree when "follow selection" is on.
- One page `.html` per surface (`sidebar.html`, `panel.html`), one CSS token file shared by both.

### 2.1 Panel shell (wide, >= 720px)

```
+----------------------------------------------------------------------------------+
| [Au] Components  Timeline  Router  Store              v2.0.0  [pick][hl][gear]   | <- tab bar 26px
+---------------------------------+-+----------------------------------------------+
| [ Find component...      ] [ref]| | <my-app> > <user-list> > <user-card>  [<>][{}]| <- pane toolbars 26px
+---------------------------------+ +----------------------------------------------+
| v my-app                        |:| > Bindables                               3  |
|   v au-viewport                 |:| v Properties                                 |
|     v user-list                 |:|     user: {id: 4, name: "Ana"}               |
|       > user-card       attr    |:|     isEditing: false                         |
|       > user-card               |:| > Lifecycle                                  |
|   > nav-bar                     |:| > Dependencies (DI)                          |
|                                 |:| > Template / bindings                        |
|                                 |:| > Evaluate                                   |
|                                 |:|                                              |
+---------------------------------+-+----------------------------------------------+
 left: tree, default 35%, min 200px     ^ splitter 1px line, 5px hit area, keyboard-resizable
```

### 2.2 Panel shell (narrow, < 720px): stacked, splitter becomes horizontal

```
+--------------------------------------------+
| [Au] Components Timeline Router Store [⋯]  |  <- overflow tabs into a menu
+--------------------------------------------+
| [ Find component...            ] [ref]     |
| v my-app                                   |
|   v user-list                              |
|     > user-card                            |  tree: default 40% height, min 96px
+==================== splitter ==============+
| <user-card>                     [<>][{}]   |
| v Properties                               |
|     user: {id: 4, ...}                     |
+--------------------------------------------+
```

Stacked, every pane can be made as low as 96px: the least sizes of a split are widths, and each counts as at most 96px of height. A split may still open higher: Services opens its two lists with 240px while no size is stored and the detail keeps its 96px.

### 2.3 Other tabs (same shell, same split)

```
Timeline                                         Router / Store
+--------------------------+-------------------+ +-------------------------+--------------------+
| [rec][clear] [filter...] | Event detail      | | Routes / store tree     | Selected route /   |
| layers: Events Nav Life. |  type, target,    | |  / (home)          *    |  state slice,      |
| 12:01:03.120 click  btn  |  payload, vm link |  |  /users/:id            |  params, actions,  |
| 12:01:03.190 nav /users  |                   | |  /settings              |  history (store)   |
+--------------------------+-------------------+ +-------------------------+--------------------+
```

### 2.4 Elements sidebar (narrow by nature, 200-400px)

```
+-----------------------------------+
| [pick] [Find...      ] [follow] v2|
+-----------------------------------+
| <user-card>  custom element [<>]{}|
| v Bindables                       |
| v Properties                      |
| > ...                             |
| Open in Aurelia panel ->          |   <- link instead of tree/timeline
+-----------------------------------+
```

---

## 3. Visual language

- **Tokens only.** All colours, fonts, sizes, row height, radius come from custom properties in `src/sidebar/tokens.css`; shared component styles live in `src/sidebar/styles/*.css`, imported by `src/sidebar/sidebar-app.css`. No literal colours in component CSS. No Tailwind, no UI kit, no icon font.
- **Accent:** Aurelia magenta (`--accent`, `--accent-text`, `--bg-selected`) is the only accent. Use it for: selection, focus ring, active tab underline, primary action, recording-adjacent emphasis. Never for body text, never for large fills.
- **Status colours** only `--danger` and `--ok` (add `--warn` if a feature needs it, defined for both themes). Do not reuse syntax colours as status.
- **Syntax colours** (`--syntax-*`) are for values/code only, matching DevTools console.
- **Themes:** light and dark are both mandatory for every new token and every screen. Source of truth is `chrome.devtools.panels.themeName` (`.dark`/`.light` on `<html>`), `prefers-color-scheme` is the fallback. Test every change in both.
- **Contrast:** WCAG AA (4.5:1) for all text, 3:1 for icons and focus ring. Fix `--text-faint` before using it for anything readable (e.g. light `#6b7075`, dark `#9aa0a6`); keep it for decoration only until then.
- **Icons:** inline SVG, 12-14px, `currentColor`, `aria-hidden="true"`, with `aria-label`/`title` on the button.
- **One action button look (round 45):** every action button is a `text-btn` with a `data-icon` from the shared set in `src/sidebar/styles/base.css` (12px CSS mask, `currentColor`): borderless, transparent, muted text, `--bg-hover` on hover, `--bg-selected` when pressed, the icon before a short label. No label starts with a glyph. Only these keep another look: disclosure headers, open-menu items, the tab strip, filter chips, inline controls of a text input or chip, inline links in text and the icon-only `tool-btn`, `icon-btn`, `row-action` buttons. No other stylesheet gives `.text-btn` a border or background; `tests/nav-action-usage.spec.ts` enforces it.
- **Switched on is pink (round 98):** every pressed button and chip has `--bg-selected` and `--text`, also under the mouse; no other stylesheet gives a pressed one a grey background (`tests/styles.spec.ts`). A chip may add its layer colour as the bottom border.
- **Counts (round 98):** "(n)" behind a title or chip and nothing at zero; a count without a title has its word in the right number (`plural` in `src/shared/notation.ts`).
- **Motion:** none beyond instant state changes; any animation guarded by `prefers-reduced-motion`.

## 4. Density and sizing

| Token / rule | Value |
|---|---|
| UI font | `--size-ui` 12px, system-ui |
| Code font | `--size-code` 11px, Menlo/Consolas |
| Row height | `--row` 20px (tree, properties, timeline, search results) |
| Toolbar / tab bar | 26px, `--bg-toolbar`, 1px `--divider` bottom |
| Indent per tree level | 12px, max visual indent 16 levels then stop indenting (show depth in tooltip) |
| Radius | `--radius` 2px; no shadows except popovers |
| Hit targets | >= 20x20px for icon buttons (DevTools norm; pointer devices only) |
| Splitter | 1px visible line, 5px hit area |
| Spacing scale (round 12) | `--space-1` 2px, `--space-2` 4px, `--space-3` 8px, `--space-4` 12px, `--space-5` 16px; no raw px for margin, padding, gap, inset or the `top`/`right`/`bottom`/`left` offsets outside `tokens.css` (`tests/spacing.spec.ts`; only the drawn `.disclosure::before` triangle is exempt); room for icons inside a text field uses `--filter-icon-room` |
| Search row keys and words (round 94) | the keyboard and the Find shortcut are code of `search-row` (`focus-list`, `data-find="tab"` on the tab root), never of a tab; "Find …" steps, "Filter …" hides; a switch that changes the list is never hidden, and no invisible control stands between two visible ones |
| Search row (round 93) | every tree or list with a search starts with the shared `search-row` (`src/sidebar/styles/search.css`): 26px, full width, no box, one hairline; magnifier at the first column; count, steps and "Clear text" only while there is text; view options as quiet buttons at its end. Never a search field in a toolbar and never the count in the status bar; the Elements pane keeps the field in its one toolbar |
| Spacing by level (round 12) | between sections `--space-4`; between groups in a section `--space-3`; between rows `--space-1` (dense lists keep `--row`); between controls in a bar `--space-2`; section body `--space-2` above, `--space-4` below and `--space-4` on the left, rows carry the `--space-3` side padding; nested content indented `--space-4` per level |
| One step per nesting level (round 16) | every level indents exactly one `--space-4` (12 px) step: the first visible content of a section's child rows starts one step right of its header's disclosure (± 2 px), never flush with it. Inspector top-level sections, Internals groups, nested property rows (`row.depth * 12px`) and the detail sections of Services, Router, Store, Plugins, Timeline and Leak check, on both surfaces, both widths and both fixtures. Set once in shared CSS (`.section-body`, `.internals-body > .section`), never per section; guarded by `misplaced()` in `e2e/helpers/indent.ts` |

No cards, no rounded panels, no padding-heavy layouts. It must read as a native DevTools panel.

**Overview (round 94), the only exception:** this page may use larger type, rounded tiles, the logo and a quiet gradient of the accent; its rules stay in `overview-tab.css` under `overview-` classes, text keeps 4.5:1, and `tests/overview-tab.spec.ts` checks that no other stylesheet takes them over.

**Graphs (round 94):** one box shape, radius 6 px, fill `--graph-surface`, a dot and a word per kind, at most four role colours, magenta only for selection, focus and the lit chain, open at 100 %, details after a click, text never below 10 px on opening. Box widths come from a grid, so a changed value moves nothing. Hover lights a chain and dims nothing. What Find in graph found has the background `--graph-match` with plain text and is never dimmed. The word of a kind carries the meaning in forced colours.

## 5. Interaction constraints

- **Hover highlight:** hovering (or keyboard-focusing) a tree row, a search result, or a timeline row with a target highlights the element on the page with an **overlay** (absolutely positioned box + name/size label in magenta), not a class on the page element. Clears on mouseleave/blur and when the panel hides. Toggle in toolbar ("hl") and in settings.
- **Picker:** same overlay; Escape cancels; click selects and focuses the tree row.
- **Search:** filters the tree in place in the panel (matches highlighted, ancestors kept, others hidden); in the sidebar it stays a dropdown. `Ctrl/Cmd+F` focuses search when focus is inside the panel. Debounce 150ms.
- **Selection:** one selected node per tab; persists across tree refresh by component id; if the node disappears, show the stale state (see 7).
- **Breadcrumb** above the inspector, each crumb selectable.
- **Settings** (gear): follow Elements selection, hover highlight on/off, show custom attributes in tree, timeline buffer size. No theme setting: the extension follows the DevTools theme (section 3, Themes). Stored via `localStorage` in the extension page, wrapped in try/catch with defaults.

## 6. Keyboard and a11y

Tree (WAI-ARIA tree pattern), mandatory:
- Roving tabindex: exactly one `treeitem` has `tabindex=0`, the rest `-1`.
- Up/Down move, Right expands or moves to first child, Left collapses or moves to parent, Home/End, type-ahead on node name, Enter/Space select, `*` expands siblings optional.
- `aria-expanded` on expandable treeitems, `aria-level`, `aria-selected`, `aria-setsize`/`aria-posinset` when virtualised.

Global:
- Tabs: `role=tablist/tab/tabpanel`, Left/Right between tabs, Ctrl+[ / Ctrl+] optional.
- Splitter: `role=separator` + `aria-orientation` + `aria-valuenow`, Left/Right (or Up/Down) resize by 16px, double-click/Enter resets.
- Search: `role=combobox`, `aria-controls`, `aria-activedescendant` (sidebar dropdown); Escape clears then blurs.
- Every icon-only button has `aria-label`; toggles use `aria-pressed`.
- Visible `:focus-visible` ring (existing 2px magenta) on every focusable element; never `outline: none` without replacement.
- Live regions: status changes (connected, recording started, tree refreshed with N components) via one polite `aria-live` region; errors `role=alert`.
- Full keyboard path: open panel -> search -> pick result -> inspect -> edit value -> Escape back, with no mouse.

## 7. States (every view must define all of these)

| State | Pattern |
|---|---|
| Detecting | centered `.notice` "Looking for Aurelia...", `aria-live=polite`, shown only after 300ms to avoid flicker |
| Not detected / disabled / extension reloaded | existing `.notice` copy; panel tabs hidden |
| Empty | one-line `.empty` text saying what to do ("Select a component in the tree or pick one on the page") |
| Loading (tree, inspector section, router, store) | keep old content, dim to 60% + thin top progress bar in `--accent`; never blank the view; no spinners in rows |
| Partial / unsupported | "Not available for Aurelia 1" (or for this feature) as `.empty` in the section, not hidden silently |
| Stale | selected node gone after navigation: keep inspector, show header note "This component is no longer on the page." + "Select parent" |
| Error | per-section inline `.notice-error` with message and "Retry"; never a global error for one failing section |
| Large data | tree virtualised above ~500 rows; property values truncated with "show more"; timeline capped by buffer setting |

## 8. Narrow widths

- Sidebar: must work at 200px. Toolbar order of collapse: version label hides first, then follow toggle moves into overflow; search always visible.
- Panel: < 720px stacks (2.2); < 400px tab labels collapse to overflow menu, inspector actions collapse into a menu.
- Names ellipsize with full name in `title`; values wrap only in expanded view.
- No horizontal page scroll anywhere; long trees scroll horizontally inside the tree pane only.
- Use container queries on the pane, not viewport media queries, so the same component adapts in sidebar and panel.

## 9. Implementation guardrails

- Aurelia 2 custom elements, registered in `src/sidebar/main.ts` (or the panel's main), template logic via getters (see CLAUDE.md).
- Shared pieces to build once: `split-pane`, `tab-bar`, `tree-view` (roving tabindex, virtualisation), `inspector` (sections), `property-list` (exists), `state-notice`.
- Only `sidebar-debug-host.ts` (and a panel equivalent) touch `chrome.*`.
- e2e: each new view gets a Playwright check for light + dark screenshot-free assertions (roles, focus order, states), plus keyboard path in section 6.

## 10. Words

UI copy uses one name per action. New copy follows this table; the Architect's drift checklist (architecture §10) checks it.

| Use | Not |
|---|---|
| Select in Components | Show in Components, Select component |
| Show in <Tab> (Services, Router, Timeline) | Open in Services, Show container |
| Reveal in Elements, Open in Sources, Open in editor, Log to console | other variants |
| Log to console as the first entry of `⋯` (only the result of Evaluate has a button) | a button in one tab and a menu entry in another |
| Jump to state: the button, or Alt+Enter on a row of the Store log. The one key of a list that changes the page; a click, Enter and a double-click never do | a jump on Enter or a double-click |
| Navigate, title "Go to /about in the page", for a route without a parameter or wildcard in its whole path: goes at once. Use in Navigate for the others: fills the field | Go in the route detail; a double-click or Alt+Enter that navigates |
| Loading … (the `…` character, U+2026), e.g. "Loading routes…" | `...` |
| Filter <things> for list filters ("Filter events"), Find <thing> for tree search ("Find component") | a bare "Filter" |
| Clear the recording: Ctrl+L (Cmd+L on macOS) | Ctrl+K |
| Empty states say what is missing and when it appears ("No channels yet. They appear when …") | internal API names without a next step |
| Unsupported on Aurelia 1: "needs Aurelia 2" plus a way to what does work | "Not supported in this version" alone |
| Track updates (setting), Updates (inspector section) | Flash components on update, update highlight, update counts, Recent updates |
| Subscribers, Received by | listeners, Delivered to, channels and signals as a list name |
| Messaging (tab), Messages / `MSG` (Timeline layer) | Event bus, `BUS`, event aggregator (except once in the tab title) |
| Store (chip and type word of a store action in the Timeline), action, Show in Store | State change, Dispatch row, Open in Store |
| The sentences of `src/shared/sentences.ts`: "This component is no longer on the page.", "The page did not answer. Reload the page.", "Could not <action>: <reason>", `No <things> match "x".` with a clear button | "detached", "hook", codes such as `not-found`, "Couldn't", a second wording |
| to console (buttons and what they announce), Esc, app | to the Console, Escape, application |
| Pause when it changes, Log changes to console | Break on change, Watch |
| Still activating, activating 2.3 s | Activation pending, pending (except promise branches) |
| no host element, shadow DOM, 2 items (tree badges); 32 components | containerless, shadow, `template`, `×2` (outside Internals); a bare count |
| Check match (Router); Waiting (Profiler) | Test; Awaited |
| Clear, Pause / Resume, Record / Stop as visible words | icon-only `⊘`, `⏸`, `▶`; a Record button that keeps its label while recording |
| Elements, Sources, Editor (header and frame buttons) | icon-only `< >`, `{ }`, pencil |
| More actions (`⋯` menu) | a menu that repeats visible buttons |
| A control that can never work on this page is hidden | disabled with "Not supported in Aurelia 1" as the only explanation |
| Open in Sources, Open in editor as text buttons in detail areas, grouped at the right end of the action row (class `open-actions`) after the actions that stay in the panel; Sources, Editor only in the inspector header and stack frames | icon-only source buttons, other orders, Open buttons before panel actions |
| created, not created yet (Services singletons) | instantiated, not instantiated |
| Regex, Refresh, Show <n> new (visible words next to the icon) | icon-only `.*`, refresh arrow, a bare count |
| Activities, All activities, Waterfall, Ranked, By component, By instance (Profiler); Instances, Updates, Time, Own time, Waiting, Requests (columns) | frames, Flame graph, self time, Awaited, Group by component, Count, Total |
| Navigation to <path>, click → <method>(), <name> activate (activity names) | frame numbers |
| started in <name> <hook>(), probably started by <name> <hook>() (it was waiting at the time), not started by a component hook | a guess stated as certain |
| Other requests (<n>) | background requests, unattributed |
| Show in Profiler, Show in Timeline, Reload and profile | Open Profiler, Open Timeline |
| Memory (tab); Take snapshot, Collect garbage, Check for leaks; Change | Heap, GC, Diff |
| Message subscribers, Signal subscribers (memory rows) | event bus subscriptions, listeners |
| Kept for reuse by Aurelia; still in memory after garbage collection | leaked (as a heading word), retained |
| toView, fromView, twoWay, oneTime (binding modes, Aurelia names; user decision round 12), title "toView: parent → component", "fromView: component → parent", "twoWay: parent ⇄ component", "oneTime: set once from the parent" | arrows `←` `→` `⇄` as the only mode, `to-view`, `two-way`, one way, "default" |
| Comes from, Reacts here, Goes to (data flow groups) | Reads, Used by, dependents, upstream, downstream |
| Navigating to <path>, Navigated to <path>, Navigation to <path> failed: <error>, Navigation to <path> cancelled (Timeline rows) | `navigation-start`, `navigation-end` |
| Selected row (Profiler details region) | a status line at the bottom |
| Zoom in (+, or Ctrl+wheel) | wheel zoom without a hint |
| Dev server (Vite) (Open with); Sent <file>:<line> to the dev server. Nothing opened? Settings > Editor | Vite, Opened … (without an answer) |
| Could not open <file> in your editor: <reason> (status bar; the sentence of the IDE is the reason, for example: In <IDE> open Settings, search for "Allow unsigned requests", turn it on and try again.) | Opened … (without an answer), the reason without the file |
