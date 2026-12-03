# UX spec: overlay-highlight-and-reveal

Owner: UI/UX. Feature 4 in `docs/team/roadmap.md`. Builds on `design-constraints.md` (DC) §5, §6, §7, §8 and `architecture.md` (ARCH) §4.1 (feature 4 hook methods) and §5.1 (selection sync). Aligns with `ux/controller-component-tree.md` (`tree-view` emits `focus(id)` for the overlay), `ux/app-timeline-tab.md` and `ux/router-tab.md` (both consume `highlight` from rows).
Vue equivalent: hover highlight, component picker, scroll-to / open component.

Out of scope (skipped on purpose): a "scroll page to component" action, multi-rect outlines for containerless components that wrap across lines (one union box is drawn), margin/padding boxes like Chrome's overlay, and iframes (top frame only, ARCH §5).

---

## 1. Surfaces and entry points

| Entry point | Panel | Elements sidebar | Triggers |
|---|---|---|---|
| Tree row (`tree-view`) | Components tab | no tree | hover, roving focus (`focus(id)` event) |
| Breadcrumb crumb | Components tab | no | hover, focus |
| Search match | in-tree match rows | dropdown `option` | hover, `aria-activedescendant` change |
| Timeline row with `componentId` | Timeline tab | no | hover, focus |
| Active route row with `componentId` | Router tab | no | hover, focus |
| Picker `[pick]` | tab bar | toolbar (exists) | click, `Alt+P` |
| Highlight toggle `[hl]` | tab bar, next to `[pick]` | settings only | click, `Alt+H` |
| Reveal in Elements `[<>]` | inspector header | inspector header (exists) | click, `Alt+E` |
| Open in Sources `[{}]` | inspector header | inspector header (new) | click, `Alt+O` |

Both surfaces render the same `<inspector-view>` header (DC §2), so the two action buttons are built once.

## 2. Mockups

The page overlay is drawn by the hook (`src/hook/overlay.ts`) on the inspected page. The DevTools UI only sends `highlight({ componentId })`.

### 2.1 Default: hovering or focusing a tree row (panel, wide)

```
DevTools: Aurelia panel                                     Inspected page
+------------------------------------+------------------+  +---------------------------------------+
| [Au] Components Timeline ...   [pick][hl*][gear]      |  |  My App                               |
+------------------------------------+------------------+  |                                       |
| [ Find component...        ] [ref] | user-card [<>][{}]  |  +----------------------+             |
| v my-app                           | v Bindables      |  |  | user-card  240 x 96  | <- label    |
|   v user-list                      |   user: {...}    |  |  +---------------+------+             |
|     > user-card   <--- hover ----- | v Properties     |  |  |###############| <- box: 1px accent |
|     > user-card                    |                  |  |  |#  Ana  [Edit]#|    border, accent  |
|   > nav-bar                        |                  |  |  |###############|    fill at 15%     |
+------------------------------------+------------------+  |  +---------------+                    |
                                                            +---------------------------------------+
 hovered row: --bg-hover. Focused row: 2px magenta focus ring. The overlay follows whichever changed last.
```

Label rules:
- Text: name in code font, then `W x H` (CSS px, rounded, rendered with `×`). Template controllers show `if`, `repeat`, etc. Containerless adds a `containerless` tag. A custom attribute shows `name (attr)` and outlines its host element.
- Placement: above the box, left-aligned. If there is no room above (`top < labelHeight`), the label goes inside the box at the top. It is clamped into the viewport horizontally.
- Box outside the viewport: no box. The label is pinned to the nearest viewport edge with an arrow, for example `user-card 240 x 96 ↓`. The page never scrolls on hover.
- Zero rect (`display:none`, empty containerless): no box. The label is pinned top-left as `user-card · not rendered`.

### 2.2 Picker active

```
DevTools                                         Inspected page (full-viewport catcher, cursor: crosshair)
+----------------------------------------------+ +----------------------------------------------+
| [Au] Components ...   [PICK*][hl][gear]      | |            +---------------------+           |
+----------------------------------------------+ |            | nav-bar  1024 x 48  |           |
| (i) Click a component on the page.           | | +----------+---------------------+---------+ |
|     Esc to cancel.                [Cancel]   | | |#### pointer is over an <a> inside      ###| |
+----------------------------------------------+ | |#### nav-bar: the nearest component is  ###| |
| v my-app                                     | | |#### outlined, not the <a>.              ###| |
|   > nav-bar   <-- row gets --bg-hover too    | | +------------------------------------------+ |
+----------------------------------------------+ +----------------------------------------------+
```

- `[pick]` has `aria-pressed=true` and the existing `.tool-btn.active` style.
- A one-row strip under the tab bar (sidebar: under the toolbar) shows the instruction and `[Cancel]`: `role=status`, `--bg-selected` background, `--text` colour, height `--row`.
- While picking, the hovered component's tree row (panel only) gets `--bg-hover` and is scrolled into view **without** taking focus, so the user sees where it sits in the tree.
- Click on the page: the picker stops, the component is selected, ancestors expand, the row scrolls into view and becomes the roving `tabindex=0` row with focus. The live region announces "Selected user-card".
- Escape (in the page or in DevTools), `[Cancel]`, `[pick]` again, `Alt+P`, or panel hide: the picker stops and the selection does not change. The live region announces "Picker cancelled".

### 2.3 Inspector header actions

```
+---------------------------------------------------------------+
| user-card  custom element                   [<>] [{}] [copy]  |
+---------------------------------------------------------------+
  [<>] title "Reveal in Elements (Alt+E)", aria-label "Reveal in Elements panel"
  [{}] title "Open in Sources (Alt+O)",    aria-label "Open component class in Sources panel"
```

The icons are inline SVG, 12px, `currentColor`, in the same stroke style as the existing `[<>]`. `[{}]` is a brace pair.

### 2.4 Empty

```
+---------------------------------------------+
| v my-app          (nothing hovered/focused:  |
|   > nav-bar        no overlay on the page)   |
+---------------------------------------------+
| Select a component in the tree or pick one   |  <- existing .empty copy; header and actions not rendered
| on the page.                                 |
+---------------------------------------------+
```

There is no overlay unless something is hovered, focused or being picked. Nothing stays on screen after the pointer or focus leaves.

### 2.5 Loading

```
+---------------------------------------------+
|=====                                         |  <- 2px --accent bar (DC §7) while the tree reloads
| v my-app        (old content at 60%)         |
|   > nav-bar                                  |
+---------------------------------------------+
```

- During a tree reload, hover highlight keeps working on rows that are already shown, because ids are stable.
- Reveal and Open are one eval each and have no spinner. While the eval is in flight, the button has `aria-disabled=true`, which blocks double fires.

### 2.6 Error / unavailable

```
+---------------------------------------------------------------+
| user-card  custom element             [<>] [{}](dim) [copy]   |
| ! Could not open in Sources: component is no longer attached.  |  <- .notice-error under the header
+---------------------------------------------------------------+
```

| Case | UI |
|---|---|
| `getComponentType` missing (Aurelia 1, old hook) | `[{}]` has `aria-disabled=true` and the title "Open in Sources is not available for Aurelia 1" |
| Eval returns `false` or `{ error }` | inline `.notice-error` with the message, `role=alert`, cleared on the next selection |
| Component detached (stale, DC §7) | both buttons `aria-disabled`; the DC stale note and "Select parent" |
| `highlight` fails or hook missing | silent: no overlay, no error UI. Hover is a hint, not an action |
| Page reloads while picking | the strip turns into `.notice-error` "Picker stopped: page reloaded"; `[pick]` is unpressed |
| Hover highlight off in settings | no overlay on hover; `[hl]` is `aria-pressed=false`. The picker still draws its overlay, because picking is useless without it |

### 2.7 Narrow

```
Panel < 400px                                   Elements sidebar 200px
+-----------------------------------+           +---------------------------+
| [Au] Components [⋯]   [pick][gear]|           | [pick] [Find...      ] [⋯]|
+-----------------------------------+           +---------------------------+
| (i) Click a component. Esc   [x]  |           | (i) Click a comp...  [x]  |  <- strip ellipsizes; [x] = Cancel
+-----------------------------------+           +---------------------------+
| user-card                     [⋯] |           | user-card             [⋯] |  <- header actions collapse to a menu
|   Reveal in Elements      Alt+E   |           |   Reveal in Elements      |
|   Open in Sources         Alt+O   |           |   Open in Sources         |
|   Copy as JSON                    |           |   Copy as JSON            |
+-----------------------------------+           +---------------------------+
```

- `[hl]` moves into the tab-bar `[⋯]` overflow before anything else. `[pick]` is never hidden.
- The overflow menus are `role=menu` / `menuitem`. Up/Down move, Escape closes and returns focus to `[⋯]`.
- Use container queries on the pane, not viewport queries (DC §8).

## 3. Interaction details

### 3.1 Hover and focus (UI side)

- Send `highlight({ componentId })` on `mouseenter` and on `focus` of a source row, including roving-focus moves from Up/Down/Home/End and type-ahead.
- Send `highlight({ componentId: null })` on `mouseleave`, on `blur` (unless focus moves to another highlight source), on the panel or pane `onHidden`, when the row is removed by a re-render, and before Reveal/Open (focus leaves the panel).
- Throttle: last-wins, at most one eval per animation frame. No delay debounce, because the overlay must feel immediate. Sweeping across 20 rows sends the latest id each frame, not a queue of 20.
- Pointer wins over keyboard: if the mouse is on row A while row B has focus, show A. On `mouseleave`, fall back to the focused row if focus is inside the tree; otherwise clear.
- Sidebar search dropdown: highlight follows `aria-activedescendant` and hover. Clear when the dropdown closes.
- Rows without a `componentId` (timeline rows without a target, inactive routes) do nothing and keep the default cursor.

### 3.2 Overlay (page side, `src/hook/overlay.ts`)

- One host element, `<au-devtools-overlay>`, is appended to `document.documentElement` on first use and kept until the hook detaches. It has a **closed** shadow root. The page's own elements keep their `className`, `style` and attributes.
- The host element **is** the box: inline `all:initial` first, then `position:fixed; pointer-events:none; z-index:2147483647` and the rect. Its bounding box equals the highlighted rect, so Playwright can assert a non-zero box with `page.locator('au-devtools-overlay').boundingBox()` without opening the closed root. It has `aria-hidden="true"` and `data-component="<name>"` for the same tests. Hidden means `display:none`.
- Rect source:
  - CE with a host element: `host.getBoundingClientRect()`.
  - Containerless CE, synthetic view, template controller: a `Range` from `controller.nodes.firstChild` to `lastChild` (fallback: the `controller.location` comment), then `range.getBoundingClientRect()`.
  - Custom attribute: its host element.
  - CE inside a shadow root: same as a CE. The overlay lives in the top document, so the component's shadow root never clips it.
- While visible, reposition on `scroll` (capture, passive) and `resize`, at most once per animation frame. Remove these listeners when hidden.

### 3.3 Picker (page side)

- `startPicker()` adds a second layer to the same shadow root: a full-viewport transparent catcher with `pointer-events:auto` and `cursor:crosshair`. The page gets no listeners, no class and no `<style>`, and app clicks never fire.
- Hit test: `document.elementsFromPoint(x, y)`, skip the overlay host, then walk up through `$au` refs and shadow hosts to the nearest component. The overlay outlines that component, not the raw element.
- Click: emit the `picked` event with the `componentId` (ARCH §5: it replaces the picker poll), then stop.
- Escape: a `keydown` listener on `window` (capture), registered only while picking, stops and emits `picker-cancelled` (no pick). The UI also handles Escape, because keyboard focus usually stays in DevTools.
- The wheel over the catcher still scrolls the page: forward the delta with `window.scrollBy`. shortcut: nested scroll containers do not scroll while picking; upgrade by hit-testing the nearest scrollable ancestor.

### 3.4 Reveal / Open

- Reveal: `inspect(getComponentHost(id))`. For containerless components, `getComponentHost` returns the first element node in `controller.nodes`, falling back to the location comment, so the UI string is the same for every kind.
- Open: `inspect(getComponentType(id))`, where the type is `definition.Type`. DevTools opens the class source (source-mapped) and switches to Sources by itself.
- Panel -> Elements selection sync (ARCH §5.1, "follow selection") reuses the Reveal eval string. There is no second variant.
- Replace today's `revealInElements(componentInfo)` path that uses `findElementByComponentInfo` with the id-based call in this change.

Eval strings (ARCH §4.1 rules: id embedded with `JSON.stringify`, try-wrapped, result `true`, `false` or `{ error }`):

```js
(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.getComponentHost && h.getComponentHost("aui-4"); if (!n) return false; inspect(n); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()
(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const t = h && h.getComponentType && h.getComponentType("aui-4"); if (!t) return false; inspect(t); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()
```

Unit tests check that each string contains `inspect(` plus `getComponentHost(` or `getComponentType(` with the JSON-encoded id. They also check that a `false` or `{ error }` result shows the inline error from §2.6.

## 4. Keyboard shortcuts

These work only while focus is inside the panel or sidebar document. Matching uses `event.code`, so Alt+letter also works on macOS layouts.

| Keys | Action | Scope |
|---|---|---|
| Up / Down / Home / End, type-ahead (tree); Up / Down (search list) | move focus; the overlay follows | tree, search |
| `Alt+P` | toggle picker | panel, sidebar |
| `Escape` | cancel the picker first; otherwise the DC rules (clear search, close menu) | panel, sidebar, page while picking |
| `Alt+E` | Reveal the selected component in Elements | panel, sidebar |
| `Alt+O` | Open the selected component in Sources | panel, sidebar |
| `Alt+H` | toggle hover highlight (same as `[hl]`) | panel |

Do not use these: `Ctrl/Cmd+Shift+C` belongs to DevTools' own element picker, and `Ctrl/Cmd+Shift+P` opens the command menu. Every shortcut appears in the button `title` (for example "Pick a component on the page (Alt+P)") and in `aria-keyshortcuts`.

## 5. Accessibility

- `[pick]` and `[hl]` are `button` elements with `aria-pressed` and `aria-label` ("Pick a component on the page", "Highlight components on hover"). Hit target is at least 20×20.
- `[<>]` and `[{}]` use `aria-disabled`, not `disabled`, when unavailable, so they stay focusable and their reason title stays readable.
- Nothing is hover-only. Keyboard users get the same overlay by moving focus.
- The overlay is a visual aid. Its facts are also in the DevTools UI: the name is in the row, and the size is in the row `title` once it is known. The overlay host is `aria-hidden="true"`, never focusable, and cannot take page focus.
- Polite live region, one per surface (DC §6): "Picker on. Click a component, Escape to cancel", "Selected user-card", "Picker cancelled". Hover changes are **not** announced, because that would be too noisy.
- Errors are `role=alert` through `.notice-error`.
- After a pick, focus moves to the selected tree row (panel) or to the inspector header (sidebar). After Reveal or Open, DevTools moves focus to the target panel. That is platform behaviour, so focus is not restored.
- Contrast: the label text must reach 4.5:1 on its background. The box border must reach 3:1 on both a white page and a near-black page. The fixed palette in §6 is checked against both.
- No transitions, so `prefers-reduced-motion` needs nothing extra. Position updates are instant.
- Forced colours: in the overlay shadow CSS, `@media (forced-colors: active)` sets the box border to `Highlight` and the label to `Canvas` / `CanvasText`.

## 6. Design constraints (binding for this change)

### 6.1 DevTools UI side (panel, sidebar, inspector header)

- Tokens only, from `tokens.css` (`sidebar-app.css` until the panel shell moves them):
  - `--bg-hover`: hovered row and the picker's hovered row
  - `--bg-selected` and `--text`: picker strip
  - `--accent` and `--on-accent`: active `[pick]` / `[hl]`, focus ring, loading bar
  - `--danger` through `.notice-error`
  - `--text-muted`: secondary strip text
  - `--row`, `--size-ui`, `--radius`: strip and menu sizing
- Reuse, with no new button styles: `.tool-btn` / `.tool-btn.active` for `[pick]` and `[hl]`; `.icon-btn` for `[<>]` and `[{}]`; `.notice`, `.notice-error` and `.empty` (or `state-notice` once it exists) for states.
- `property-list` is reused unchanged. Its rows are not highlight sources, because values are not components. If feature 3 renders a component-reference value as a link, that link uses the shared helper below.
- One shared helper wires every highlight source, for example a custom attribute `highlight-source.bind="componentId"`. It handles mouseenter, mouseleave, focus, blur, the throttle and the settings check. Tree rows (through `tree-view`'s `focus(id)` event), crumbs, search options, timeline rows and route rows all use it. Do not copy the listeners into each view.
- Settings key `au-devtools.hoverHighlight` (default `true`), owned by aurelia-panel-shell (`PREF_HOVER_HIGHLIGHT`), read and written through `readPref`/`writePref` in `src/sidebar/preferences.ts`. The shell's existing `[hl]` toggle and settings checkbox share this one state.
- Only `sidebar-debug-host.ts` (and the panel equivalent) builds eval strings or touches `chrome.*` (DC §9).

### 6.2 Page side (`src/hook/overlay.ts`), where extension tokens cannot reach

- A fixed palette that does not follow the page theme (Chrome's own overlay works the same way). Declare it as constants at the top of `overlay.ts` with a one-line comment that points to `tokens.css`:
  - box: `1px solid #b6307f` (light `--accent`), fill `rgba(182, 48, 127, 0.15)`
  - label: background `#202124`, name `#f09ac9` (dark `--accent-text`), size `#e8eaed`, 11px `Menlo, Consolas, monospace`, radius 2px, padding 2px 6px
  - These are the only literal colours allowed outside the token file.
- The only page DOM change is the single `<au-devtools-overlay>` host. Nothing goes into the page `<head>`. All CSS lives in the closed shadow root.
- Delete the old picker eval in `sidebar-debug-host.ts` (`.aurelia-picker-highlight`, `#aurelia-picker-styles`, `__aureliaDevtoolsStopPicker`, picker polling) in this change. Do not keep two paths.

### 6.3 Tests that prove the acceptance criteria

- Playwright (fixture app):
  - Highlight a CE: `au-devtools-overlay` has a non-zero box, and the CE host's `className` is unchanged.
  - Highlight the containerless CE: the box is non-zero.
  - Sending `null` or calling `stopPicker` hides the box.
  - Escape during picking emits no `picked`. A click emits `picked` with the expected id.
- Unit (`bun test`):
  - The Reveal and Open eval strings and their result mapping (§3.4).
  - Highlight source helper with a fake rAF: hover, focus, mouseleave, blur order; last-wins; the setting off means no eval.
  - `onHidden` sends `highlight(null)` and `stopPicker()`.
  - `overlay.ts` in happy-dom: closed shadow root, `all:initial` on the host, and the rect from a `Range` for a fake containerless controller (stubbed `getBoundingClientRect`).
- Manual checklist (ARCH §7 gap): `inspect()` really jumps in Elements and Sources, in light and dark DevTools, on the fixture and on a shadow-DOM CE.

## 7. Open questions

1. Should `Alt+E` / `Alt+O` also act on the **focused** tree row when nothing is selected? Proposal: act on focus if the tree has focus, otherwise on the selection.
2. Should Reveal also scroll the page element into view (`scrollIntoView({ block: 'nearest' })`)? It is Vue's "scroll to component". Proposal: not in this change. Add it as a separate action if users ask, because silently scrolling the app is surprising.
