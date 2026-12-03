# UX spec: `aurelia-panel-shell`

Owner: UI/UX. Status: input for the OpenSpec change `aurelia-panel-shell` (roadmap #2).
Binding parents: `../design-constraints.md` (DC) and `../architecture.md` (ARCH). This file only adds detail for this change. Where it is silent, DC wins.
Vue equivalent: the Vue DevTools top-level panel with feature tabs, a split pane (tree | inspector) and a settings gear.

Scope of this change is the **shell**: tab bar, split pane, shared inspector, states, settings, tokens. Tab contents other than Components are placeholders that the later changes fill (`app-timeline-tab`, `router-tab`, `state-store-tab`). The Components tree in this change reuses the current tree rows from `sidebar-app` (moved, not rewritten). `controller-component-tree` replaces the data source later.

---

## 1. Acceptance -> UX decision map

| # | Acceptance | Where specified |
|---|---|---|
| A1 | `panel.html` + debug host, `role=tablist` with Components, Timeline, Router, Services, Store; Left/Right move, `aria-selected` follows | §3.1, §5.1 |
| A2 | `role=separator` with `aria-valuenow`; arrows 16px; Enter resets; stacks below 720px pane width via container query | §3.2, §4.5, §5.2 |
| A3 | Same inspector tag in `sidebar.html` and `panel.html` | §6 (`<inspector-view>`) |
| A4 | Sidebar has no tree/timeline, has "Open in Aurelia panel", no horizontal scroll at 200px | §4.6, §8 |
| A5 | detecting (300ms), not detected, disabled, empty, per-section error + Retry; one polite live region | §4.2-4.4, §7 |
| A6 | Text tokens 4.5:1 in `.light` and `.dark` (unit test); `--text-faint` fixed; dark block merged | §9 |
| A7 | Gear: follow selection, hover highlight, theme override; try/catch `localStorage` | §4.7, §10 |

---

## 2. Component inventory (build once, used by both surfaces)

All in `src/sidebar/components/` (ARCH §2: the shared UI folder keeps its name). Aurelia 2 custom elements, template logic in getters.

| Element | New / reuse | Responsibility | Used by |
|---|---|---|---|
| `<property-list>` | **reuse as is** | Every key/value list in the inspector and in later tabs (route params, store state, timeline payload). Do not write a second value renderer. | inspector, later tabs |
| `<inspector-view>` | **extract** from `sidebar-app.html` (the inspector sections block, minus Timeline) | Header (name, kind, actions `<>` `{}`), breadcrumb slot, sections. Bindable: `component`, `host` (the debug host consumer), `compact` (bool). No `chrome.*`. | sidebar, panel Components tab |
| `<tab-bar>` | new | `role=tablist`, roving focus, overflow menu < 400px. Bindable: `tabs` (`{id,label}[]`), `active` (two-way). | panel |
| `<split-pane>` | new | Two slots (`start`, `end`), separator, container-query stacking, size persistence. Bindable: `storage-key`, `default-ratio` (0.35), `min-start` (200px), `min-end` (240px). | panel tabs (all five use the same split, DC §2.3) |
| `<state-notice>` | new (wraps existing `.notice` / `.empty` / `.notice-error` CSS) | One element for every state in §7. Bindable: `state`, `title`, `message`, `retry` (callback). Renders the existing classes, so sidebar CSS keeps working. | everywhere |
| `<settings-popover>` | new | Gear menu, §4.7. | panel, sidebar |
| `panel-app` | new (`src/panel/panel-app.*`) | Shell only: tab bar, gear, live region, detection state. Tabs are `<components-tab>`, `<timeline-tab>`, `<router-tab>`, `<services-tab>`, `<store-tab>` (last four are stubs here). | panel |

Not in this change: `tree-view` with roving tabindex and type-ahead (owned by `controller-component-tree`). The shell must not block it: the tree lives in the `start` slot of `<split-pane>` and is swapped later without touching the shell.

---

## 3. Layout

### 3.1 Tab bar (26px, `--bg-toolbar`, 1px `--divider` bottom)

```
+--------------------------------------------------------------------------------+
|[Au] Components  Timeline  Router  Services  Store        v2.1.0  [pick][hl][⚙] |
|     ==========                                                                 |
+--------------------------------------------------------------------------------+
     ^ active tab: --text, 2px --accent underline (inset box-shadow, no layout shift)
       inactive:   --text-muted; hover --bg-hover; focus-visible: 2px --accent outline, offset -2px
```

- `[Au]` is the 14px logo, decorative (`aria-hidden`), not a button.
- Right group is a separate `role=toolbar` (`aria-label="Panel actions"`). `pick` and `hl` are disabled (not hidden) until `overlay-highlight-and-reveal` lands; `hl` is a toggle with `aria-pressed` mirroring the setting.
- Version label is `--text-muted`, `--size-code`. It hides first when the bar is narrow.
- Tab labels are text only. No counts in tabs (counts change constantly and would spam the screen reader through the tab name).

### 3.2 Components tab, wide (pane >= 720px)

```
+--------------------------------------------------------------------------------+
|[Au] Components  Timeline  Router  Services  Store        v2.1.0  [pick][hl][⚙] |
+-----------------------------+-+------------------------------------------------+
| [ Find component...    ][⟳] | | my-app › user-list › user-card       [<>][{}]  |  <- pane toolbars 26px
+-----------------------------+ +------------------------------------------------+
| v my-app                    |:| v Bindables                                  2 |
|   v au-viewport             |:|     user      {id: 4, name: "Ana"}             |
|     v user-list             |:|     editable  false                            |
|       > user-card           |:| > Properties                                 5 |
|       > user-card           |:| > Lifecycle                                    |
|   > nav-bar                 |:| > Dependencies (DI)                            |
|                             |:| > Template / bindings                          |
|                             |:| > Evaluate                                     |
+-----------------------------+-+------------------------------------------------+
  start: 35% default, min 200px  ^ separator: 1px --divider line, 5px hit area,
                                   cursor col-resize, hover/focus/drag: 1px -> 2px --accent
```

### 3.3 Components tab, narrow (pane < 720px): stacked

```
+-----------------------------------------------------+
|[Au] Components Timeline Router Services Store  [⚙] |   version label hidden
+-----------------------------------------------------+
| [ Find component...               ][⟳]             |
| v my-app                                            |
|   v user-list                                       |   start: 40% height default, min 96px
|     > user-card                                     |
+===================== separator ======================+   aria-orientation=horizontal, row-resize
| user-card                                 [<>][{}]  |
| v Bindables                                       2 |
|     user  {id: 4, ...}                              |
+-----------------------------------------------------+
```

### 3.4 Very narrow (pane < 400px): tabs overflow

```
+----------------------------------+
|[Au] Components ▾          [⚙]   |   active tab label + menu button (aria-haspopup=menu)
+----------------------------------+
```

The menu lists all five tabs as `role=menuitemradio` with `aria-checked`. The `tablist` stays in the DOM (hidden with `display:none` only below 400px) so A1 is tested at the default viewport.

### 3.5 Other tabs (placeholders in this change)

```
+--------------------------------------------------------------------------------+
|[Au] Components  Timeline  Router  Services  Store                         [⚙] |
|                 ========                                                       |
+-----------------------------+-+------------------------------------------------+
|                             |:|                                                |
|   Timeline arrives in a     |:|                                                |
|   later version.            |:|                                                |
+-----------------------------+-+------------------------------------------------+
```

Placeholder = `<state-notice state="empty">` with "Coming in a later version." Each stub already uses `<split-pane>` so later changes only fill slots. v1 apps: Router and Store show "Not supported in Aurelia 1" (DC §7 partial) once their change lands; in this change the placeholder copy is enough.

---

## 4. States (mockups)

All states render through `<state-notice>`. Copy is final unless the PO changes it. Global states replace the tab content **and hide the tablist** (DC §7). Section states stay inside their section.

### 4.1 Detecting (shown only after 300ms; before that the pane is blank `--bg`)

```
+--------------------------------------------------------------+
|[Au]                                                     [⚙]  |
+--------------------------------------------------------------+
|                                                              |
|                 Looking for Aurelia...                       |   .notice, --text-muted
|        Checking the inspected page for an Aurelia app.       |
|                                                              |
+--------------------------------------------------------------+
```

Implementation: a `setTimeout(300)` sets `showDetecting`; cleared when detection resolves. No timer runs while the panel is hidden (ARCH §6). Gear stays reachable in every global state (theme override must work on a "not detected" page).

### 4.2 Not detected / disabled / extension reloaded

```
+--------------------------------------------------------------+
|[Au]                                                     [⚙]  |
+--------------------------------------------------------------+
|              No Aurelia application detected                 |  .notice-title
|   Reload the page after the app starts, or check that it     |
|   runs Aurelia 1 or 2.                       [ Check again ]  |
+--------------------------------------------------------------+

|        Aurelia DevTools is disabled on this page             |  (opt-out; no button)
|   The page opted out of inspection.                          |

|              Extension was reloaded                          |  .notice-error, role=alert
|   Close and reopen DevTools to reconnect.                    |
```

Reuse the existing sidebar copy verbatim (`sidebar-app.html` lines 2-20); move it into `<state-notice>` so both surfaces share it.

### 4.3 Empty (detected, nothing selected)

```
+-----------------------------+-+--------------------------------------+
| [ Find component...    ][⟳] | |                                      |
| v my-app                    |:|  Select a component in the tree or   |   .empty
|   > nav-bar                 |:|  pick one on the page.               |
+-----------------------------+-+--------------------------------------+
```

Tree empty (app has no components yet): `.empty` "No components rendered yet." in the start slot.

### 4.4 Loading and per-section error

```
+------------------------------------------------+
| user-card                            [<>][{}]  |
|▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔| <- 2px --accent bar, top of the pane being loaded
| v Bindables  (old content at opacity .6)     2 |
|     user  {id: 4, ...}                         |
| v Dependencies (DI)                            |
|  ! Could not read dependencies:                |   .notice-error inline, --danger title
|    TypeError: container is undefined  [Retry]  |   message in --text, --size-code
| v Properties                                 5 |   other sections unaffected
+------------------------------------------------+
```

Rules:
- Loading keeps old content, dims to 60% (`opacity:.6`, `aria-busy="true"` on the pane), and shows the bar. No spinners in rows. Bar animation only under `prefers-reduced-motion: no-preference`; otherwise a static bar.
- Error source is the hook's `{ error: string }` result (ARCH §4.1). Retry re-runs only that section's call. Error block is `role=alert` only on first appearance (not re-announced on re-render). Retry button: `class="text-btn"`, `aria-label="Retry <section name>"`.
- Tree error: same pattern in the start slot, the inspector stays.

### 4.5 Narrow / resize states

| Pane width | Layout | Changes |
|---|---|---|
| >= 720px | side by side | separator vertical (`aria-orientation=vertical`), Left/Right |
| 400-719px | stacked | separator horizontal, Up/Down; version label hidden |
| < 400px | stacked | tabs collapse to menu; inspector header actions `[<>][{}]` collapse into a `⋯` menu |

Breakpoints are **container queries** (`container-type: inline-size` on `panel-app` root and on `<split-pane>` host), never viewport media queries (DC §8).

### 4.6 Elements sidebar (200px)

```
+------------------------------+
|[pick][ Find...      ][follow]|   version label hidden < 240px
+------------------------------+
| user-card            [<>][{}]|
| v Bindables                2 |
|   user  {id: 4, n…           |   values ellipsize, title= full text
| > Properties               5 |
| > Lifecycle                  |
+------------------------------+
| Open in Aurelia panel  ->    |   sticky bottom row, 26px, --bg-toolbar, link style
+------------------------------+
```

- Tree block, its toggle and the Timeline section are removed from the sidebar template (A4).
- The link is an `<a href="#" role="link">` styled with `--accent-text`, underline on hover/focus. It sends `OpenPanelMessage` with the selected `componentId` (ARCH §5.1). On Chrome < 140 (no `panel.show()`), the link text changes to "Switch to the Aurelia tab" after click, announced via the live region.
- `body { overflow-x: hidden }` is **not** the fix for A4; the test measures `scrollWidth <= clientWidth` on the scroller, so every row must actually fit: `min-width:0` on flex children, ellipsis on names/values, toolbar items shrink (search input `flex:1 1 60px; min-width:0`).

### 4.7 Settings (gear)

```
                                   +--------------------------------+
                                   | Settings                       |
                                   |--------------------------------|
                                   | [x] Follow Elements selection  |
                                   | [x] Highlight on hover         |
                                   | Theme   ( ) Auto (•) Light     |
                                   |         ( ) Dark               |
                                   +--------------------------------+
```

- Popover anchored under the gear, right-aligned, `--bg`, 1px `--divider`, the only allowed shadow (DC §3). Width 220px, max `calc(100% - 16px)`.
- Gear: `aria-label="Settings"`, `aria-haspopup="dialog"`, `aria-expanded`. Popover is `role=dialog` `aria-label="Settings"`, non-modal: focus moves to the first control on open; Escape or outside click closes and returns focus to the gear. Tab cycles inside while open.
- Controls are native `<input type=checkbox>` / `<input type=radio>` in a `<fieldset><legend>Theme</legend>`. Changes apply immediately, no Save button.
- "Highlight on hover" is stored and shown now; the overlay itself is wired in `overlay-highlight-and-reveal`.
- Theme override: Auto = current behavior (`chrome.devtools.panels.themeName`, then `prefers-color-scheme`); Light/Dark set `.light`/`.dark` on `<html>` directly.

---

## 5. Interaction details

### 5.1 Tabs

- WAI-ARIA tabs, **automatic activation**: Left/Right move focus and select (A1 requires `aria-selected` to follow arrows). Home/End go to first/last. Wrap at ends.
- Roving tabindex: active tab `tabindex=0`, others `-1`. Tab key leaves the tablist into the active `tabpanel`.
- Each tab: `id="tab-<id>"`, `aria-controls="panel-<id>"`. Each panel: `role=tabpanel`, `aria-labelledby="tab-<id>"`, `tabindex=0` only when it has no focusable content.
- Inactive tab panels stay mounted but hidden (`hidden` attribute) so selection, scroll and split sizes survive tab switches. Timers/streams in hidden tabs pause (ARCH §6).
- Last active tab persisted (`au-devtools.panel.tab`).

### 5.2 Split pane

- Separator: `role=separator`, `tabindex=0`, `aria-orientation`, `aria-valuenow` = start pane size in **percent** (integer 0-100), `aria-valuemin`/`aria-valuemax` from the min sizes, `aria-controls` = start pane id, `aria-label="Resize component tree"`.
- Keys: Left/Right (vertical) or Up/Down (horizontal) by **16px**; Shift+arrow by 64px; Home/End to min/max; **Enter** and double-click reset to default ratio. Clamped to `min-start`/`min-end`.
- Pointer: drag with pointer capture; `user-select:none` on the pane during drag.
- Size is stored as a ratio per orientation (`au-devtools.split.<storage-key>.<h|v>`) so a resize in stacked mode does not wreck the wide layout.
- `aria-valuenow` updates on every resize (keyboard and pointer). Not announced in the live region (screen readers read valuenow already).

### 5.3 Selection and search (shell-level only)

- Selecting a tree row updates `<inspector-view>` and the breadcrumb. Breadcrumb crumbs are buttons; the last one is `aria-current="true"` and not clickable.
- Search in the panel filters the tree in place (DC §5) when `controller-component-tree` lands; in this change the existing dropdown search is reused unchanged in the start-pane toolbar.
- Follow selection: same semantics as the sidebar's existing toggle, but the setting lives in the gear for the panel; the sidebar keeps its toolbar toggle and both read the same key.

---

## 6. Shared inspector contract

- Tag: **`<inspector-view>`** in both `sidebar.html`-rendered `sidebar-app` and `panel-app` (A3: Playwright asserts `page.locator('inspector-view')` count >= 1 on both pages).
- Extraction is a move: sections, their `aria-expanded` headers, `section-count`, and all `<property-list>` usages go into `inspector-view.html`. `sidebar-app` keeps toolbar, search dropdown, notices and the new link.
- Timeline section is **removed** from the inspector (DC §2). The existing `timeline*` CSS stays until `app-timeline-tab` reuses or deletes it.
- Section expanded state keeps the existing key `au-devtools.sections` (shared across surfaces, intentional).
- `compact` mode (sidebar): header actions collapse into `⋯` below 260px.

---

## 7. Live region and announcements

One region per document, owned by the shell (`panel-app` / `sidebar-app`), never by sections:

```html
<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">${statusMessage}</div>
```

| Event | Message |
|---|---|
| detection resolves | "Aurelia 2 app detected" / "No Aurelia application detected" |
| tree refreshed | "Component tree updated, 14 components" (throttle: max one per 2s) |
| section error | not here: errors use `role=alert` inline |
| settings change | "Theme set to dark" etc. |
| open-panel fallback | "Switch to the Aurelia tab to see the component" |

The detecting notice (§4.1) does **not** add its own `aria-live` in the panel: it writes "Looking for Aurelia" to the one region. (The current sidebar notice has its own `aria-live`; remove it so A5's "one region" holds.) Add `.sr-only` utility to `tokens.css`.

---

## 8. Keyboard shortcuts (all scoped to the panel document)

| Keys | Action |
|---|---|
| Left / Right, Home / End (in tablist) | Move + select tab |
| Ctrl+[ / Ctrl+] | Previous / next tab from anywhere in the panel (optional per DC; cheap, include) |
| Ctrl/Cmd+F | Focus search in the active tab's start pane (preventDefault only when the panel has focus) |
| Arrows / Shift+Arrows (on separator) | Resize 16 / 64px |
| Enter, double-click (on separator) | Reset split |
| Home / End (on separator) | Min / max |
| Escape | Close settings popover -> clear search -> cancel picker (first that applies) |
| F6 | Cycle focus: tab bar -> start pane -> end pane (DevTools convention; optional) |

No single-letter shortcuts (they collide with type-ahead in the tree).

Full keyboard path to verify in e2e: Tab to tablist -> Right to Timeline -> Left back -> Tab into tree -> Enter selects -> Tab to separator -> Right x2 (valuenow increases) -> Enter (reset) -> Tab to inspector section header -> Space expands.

---

## 9. Tokens and contrast (A6)

Move the `:root` token block from `sidebar-app.css` to `src/sidebar/tokens.css`, imported by both pages. No literal colours in component CSS.

**Merge the duplicated dark block.** A selector list cannot span an at-rule, so `:root.dark` and the `prefers-color-scheme` media block can only be one copy if the media block goes away. Decision:

```css
:root      { color-scheme: light; /* light values */ }
:root.dark { color-scheme: dark;  /* dark values, the only copy */ }
```

`main.ts` (sidebar and panel) resolves the class at startup and on change: theme setting (`light`/`dark`) wins, else `chrome.devtools.panels.themeName`, else `matchMedia('(prefers-color-scheme: dark)')` with a `change` listener. This is today's theme toggle in `sidebar-app.ts` (`classList.toggle('dark'|'light')`) plus one fallback line, and it is the same code path the theme override (§4.7) needs.

**Token value changes** (measured, WCAG 2.x relative luminance):

| Token | Light old -> new | Dark old -> new | Worst background, ratio after |
|---|---|---|---|
| `--text-faint` | `#80868b` (3.32 on toolbar) -> **`#6b7075`** | `#80868b` (3.90 on toolbar) -> **`#8f949a`** | light on `--bg-toolbar` 4.51; dark on `--bg-toolbar` 4.70 |
| `--text`, `--text-muted`, `--accent-text`, `--danger`, `--ok` | unchanged | unchanged | all >= 4.5 on `--bg`, `--bg-toolbar`, `--bg-inset` (lowest: light `--ok` 4.52 on toolbar) |

Found while measuring, must be handled in this change:
- On a **selected row** (`--bg-selected` composited over `--bg`), dark `--text-muted` is 4.36 and `--text-faint` fails in both themes. Rule: inside `.selected` rows, secondary text uses `--text`. The unit test includes the composited selected background.
- `--text-muted` on `--bg-active` over the toolbar is 4.37 (light). Rule: pressed/active toolbar buttons use `--text`.
- Focus ring / separator accent: `--accent` is >= 5.09 on every background, passes 3:1.

**Unit test** (`tests/tokens.spec.ts`): parse `tokens.css`, resolve `.light` (base `:root`) and `.dark` values, alpha-composite `rgba` tokens over `--bg`, and assert >= 4.5 for each pair: {`--text`, `--text-muted`, `--text-faint`, `--accent-text`, `--danger`, `--ok`} x {`--bg`, `--bg-toolbar`, `--bg-inset`}, plus `--text` on `--bg-selected`, `--on-accent` on `--accent`. A ~15-line luminance helper in the test file; no dependency.

New tokens allowed in this change: none required. If the loading bar needs a track, use `--divider-soft`. Do not add `--warn` here.

---

## 10. Settings persistence (A7)

| Key | Type | Default | Shared with sidebar |
|---|---|---|---|
| `au-devtools.followChromeSelection` | `'true' \| 'false'` | `true` | yes (existing key) |
| `au-devtools.hoverHighlight` | `'true' \| 'false'` | `true` | yes |
| `au-devtools.theme` | `'auto' \| 'light' \| 'dark'` | `auto` | yes |
| `au-devtools.panel.tab` | tab id | `components` | panel only |
| `au-devtools.split.<key>.<h\|v>` | ratio `0..1` | 0.35 / 0.40 | panel only |
| `au-devtools.sections` | JSON | existing | yes (existing key) |

- Reuse `restorePreferences` / `persist` from `sidebar-app.ts` (move to one small shared helper, both wrapped in try/catch exactly as today). Invalid stored values fall back to defaults silently.
- Extension pages share one origin, so sidebar and panel see the same values. Listen to the `storage` event so a change in one surface updates the other live.
- e2e: stub `localStorage.setItem` to throw, open settings, toggle -> UI still updates, no console error.

---

## 11. Design constraints checklist for the spec / review

- [ ] Only tokens from `tokens.css`; no literal colours, no new fonts, 12px UI / 11px code, `--row` 20px, 26px bars, `--radius` 2px, no shadows except the settings popover.
- [ ] `<property-list>` is the only value renderer; `<state-notice>` the only state renderer; `<inspector-view>` the only inspector.
- [ ] Container queries for 720px / 400px; no viewport media queries for layout.
- [ ] One `role=status aria-live=polite` region per document; errors `role=alert` inline per section.
- [ ] Every icon button has `aria-label`; toggles `aria-pressed`; `:focus-visible` ring on tabs, separator, gear, Retry, link.
- [ ] `prefers-reduced-motion` respected for the loading bar.
- [ ] Both themes checked in e2e by setting `.light` / `.dark` on `<html>` (no screenshots).
- [ ] `chrome.*` only in `sidebar-debug-host.ts` / `devtools.ts`; the panel's main reuses `SidebarDebugHost`.

## 12. Open questions for PO / Architect

1. Chrome < 140 fallback copy "Switch to the Aurelia tab" (ARCH §11) is assumed acceptable.
2. Dropping the `prefers-color-scheme` CSS fallback in favour of a `matchMedia` class switch (§9) changes first-paint behavior by one frame before `main.ts` runs. Acceptable for a DevTools page; Architect to confirm, otherwise keep the media block and add a build-time copy.
3. Tabs Timeline/Router/Services/Store are visible as placeholders before their changes ship. Alternative: hide them until implemented. Spec assumes visible (A1 requires all five).
