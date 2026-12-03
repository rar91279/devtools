# UX spec: update-highlighting

Owner: UI/UX. Feature A3 in `docs/team/angular-devtools-analysis.md`, item 4 of "Next: inspired by Angular DevTools" in `roadmap.md`. Mechanism and limits: `aurelia-capabilities.md` §13.1 (spike). Builds on `design-constraints.md` (DC) §3 to §8, `ux/overlay-highlight-and-reveal.md` (OHR) for the page overlay and `ux/controller-component-tree.md` (CCT) for tree rows.
Angular equivalent: "Highlight components undergoing change detection" plus the change-detection counts in the tree.

What the user gets: an opt-in setting. While it is on, every component whose template writes to the DOM gets a short magenta outline on the page, and its row in the Components tree shows how many times that happened (`×3`).

Out of scope (named, not built): a per-binding breakdown ("which binding updated"; that is A5 `reactivity-graph`), counts in the Elements sidebar inspector, counts rolled up onto collapsed ancestors, a history or timeline of updates (A2 `performance-track` covers time), flashing template controllers or repeat items separately from their component, and Aurelia 1.

---

## 1. Meaning of an "update" (copy must match this)

- A component counts one update each time a binding **in its own template** writes to the DOM after the component has finished activating. This covers text `${x}`, property bindings, interpolated attributes and `attr`/`.class`/`.style` bindings.
- The first render does not count. Activation-time writes (controller state "activating") are skipped, so opening a page or toggling an `if` does not light everything up.
- Updates inside `if`, `repeat`, `with`, `switch`, `au-slot` and other template-controller views count on the **nearest custom element** that owns that template, not on the template-controller row. Example: `${user.name}` inside `repeat.for` in `app` counts on `app`.
- A `value.bind="x"` from a parent to a child bindable is a binding in the **parent's** template, so the parent flashes, not the child. The child flashes only when its own template then writes to the DOM. Say this in the setting hint (§2.1) and in the user guide.
- Several writes by one component in one animation frame produce **one** flash, but each write adds to the count. Clicking `counter +` once gives `counter ×1` and no change on `app`.

Help text in the settings popover (one line, `--text-muted`): "Outlines a component when a binding in its template updates the DOM."

## 2. Mockups

### 2.1 Turning it on (settings popover, panel and sidebar)

```
                                  [pick][hl][gear]
                       +------------------------------------+
                       | Settings                           |
                       | [x] Follow Elements selection      |
                       | [x] Highlight on hover             |
                       | [x] Flash components on update     |  <- new, default off
                       |     Outlines a component when a    |  <- .setting-hint, --text-muted, 11px
                       |     binding in its template        |
                       |     updates the DOM. (Alt+U)       |
                       | Theme ( ) Auto (o) Light ( ) Dark  |
                       | Timeline buffer size [ 500 ]       |
                       +------------------------------------+
```

- The checkbox sits directly under "Highlight on hover" because both control page overlays.
- One state, two entry points: the checkbox and `Alt+U` read and write the same preference (§6). There is no tab-bar toggle: the tab bar already holds `[pick][hl][gear]`, and this is a rarely toggled diagnostic.

### 2.2 Default, setting on: page flash + tree counts (panel, wide)

```
DevTools: Aurelia panel                                          Inspected page
+--------------------------------------------+-----------------+ +--------------------------------+
| [Au] Components Timeline Router ... [pick][hl][gear]         | |  My App                        |
+--------------------------------------------+-----------------+ |                                |
| [Q Find component... ][x] [Clear counts][↻]| counter [<>][{}]| |  counter ×2                    | <- label inside box, top-left
| v app                                      | v Bindables     | |  +=========================+   |
|   v counter                           ×2   | ...             | |  ||  Main Counter: 2  [+]  ||   | <- 2px magenta border, no fill
|   > counter                                |                 | |  +=========================+   |    fades out over 600ms
|   v if                       tc            |                 | |                                |
|       toggled-panel                        |                 | |  +--------------------------+  |
|   v repeat                   tc            |                 | |  | Other Counter: 0   [+]   |  | <- no flash, no count
|     > user-card                       ×5   |                 | |  +--------------------------+  |
+--------------------------------------------+-----------------+ +--------------------------------+
  ×N: right-most badge, --size-code, --text-muted.
  For 600ms after it changes it is --accent-text, then back to --text-muted.
```

Page overlay (drawn by the hook, OHR §3.2 rules apply):
- One flash box per updated component per frame. Rect: the component's host rect, or the `Range` rect for containerless components (same rect code as OHR §3.2).
- Box: `2px solid #b6307f`, no fill. A different weight from the hover box (1px + 15% fill), so both can show at once and stay distinguishable. When the box is at least 40px wide and 20px tall, a label goes inside it at the top-left: the name in `#f09ac9` and `×N` in `#e8eaed` on `#202124`, the same label style as OHR §6.2. Smaller boxes get no label.
- Lifetime 600ms from the **last** update. Another update within that window restarts the timer and refreshes the label count. It does not stack a second box.
- Fade: opacity 1 to 0 over the last 300ms. With `prefers-reduced-motion: reduce` there is no fade: the box stays fully opaque for 600ms and is then removed.
- Off-screen or zero rect: no box and no edge arrow (unlike hover, which is a request for one thing). The count still increments.

### 2.3 Empty: setting on, nothing has updated yet

```
+--------------------------------------------+
| [Q Find component... ][x] [Clear counts][↻]|   <- Clear counts aria-disabled (all counts are 0)
| v app                                      |
|   v counter                                |   <- no ×N badges; no empty-state text,
|   > counter                                |      the tree is the content
+--------------------------------------------+
```

No hint text is added to the tree. The only visible sign that the feature is on is the `Clear counts` button. The setting off removes that button and every `×N` badge.

### 2.4 Loading: tree refresh or re-snapshot

```
+--------------------------------------------+
|==========                                  |   <- existing 2px --accent progress bar (DC §7)
| v app                    (old rows at 60%) |
|   v counter                           ×2   |   <- counts stay; they are keyed by component id
+--------------------------------------------+
```

- Counts belong to `aui-N` ids. They survive refreshes. A component that leaves the tree loses its count.
- Page reload or navigation to a new document resets every count to 0. The setting stays on and is sent to the new hook as soon as it is injected, the same path as other settings.
- Enabling has no loading UI. The hook patches the binding prototypes in a single synchronous call, and counts appear when the next update happens.

### 2.5 Error / unavailable

```
Aurelia 1 page                               Hook failed to patch
+------------------------------------+       +------------------------------------+
| [ ] Flash components on update     |       | [x] Flash components on update     |
|     Not available for Aurelia 1.   |       | ! Could not attach to bindings:    |  <- .notice-error, role=alert
|                                    |       |   <message>                [Retry] |
+------------------------------------+       +------------------------------------+
  checkbox aria-disabled=true, Alt+U          checkbox stays checked (the preference is
  does nothing, live region says              kept). Retry calls enable again.
  "Not available for Aurelia 1"
```

| Case | UI |
|---|---|
| Aurelia 1 | checkbox `aria-disabled=true` with the hint replaced by "Not available for Aurelia 1." `Alt+U` announces the same text and changes nothing |
| `enableUpdateHighlight` missing (older hook) or eval `{ error }` | inline `.notice-error` under the checkbox, with Retry. Tree badges and Clear counts are hidden |
| No binding prototype found (app has no bindings yet) | not an error. The hook retries the prototype lookup on the next tree change. No UI |
| Extension invalidated / not detected | the existing global notices (DC §7). The setting stays readable in the gear |

### 2.6 Narrow

```
Panel tree pane < 320px (container query)       Elements sidebar 200px
+------------------------------+                +---------------------------+
| [Q Find...    ][x] [×0][↻]   |                | [pick] [Find...      ] [⋯]|
| v app                        |                | user-card       [<>] [⋯]  |
|   v counter              ×2  |                | v Bindables               |
|   > user-card   tc       ×5  |                | ...                       |
+------------------------------+                +---------------------------+
 "Clear counts" collapses to "×0" (same aria-label).     Sidebar: no tree and no counts. The page flash
 The kind badges (tc, containerless, ...) hide before    works the same, because it is page-side and
 the ×N badge. ×N is never ellipsized.                   shares the preference and Alt+U.
```

## 3. Interaction details

### 3.1 Turning it on and off
- On: the UI calls `enableUpdateHighlight(true)` in the page hook. The hook patches the `updateTarget` prototypes once (§13.1: ContentBinding, PropertyBinding, InterpolationBinding, plus AttributeBinding when present) and sets its flag. Counts start at 0.
- Off: `enableUpdateHighlight(false)` clears the flag. The patches stay in place as a single flag check (acceptance: no other work while off). The UI removes visible flash boxes and drops every count.
- The setting is per user (preference), not per page. When DevTools closes, the hook must stop flashing: no DevTools UI means no way to turn it off. Hiding the Aurelia panel does **not** stop it, because users watch the page while sitting in Elements or Console. Architecture decides how the hook learns that DevTools closed (devtools port disconnect relayed through the content script, as for the picker).

### 3.2 Counts in the tree
- The hook owns the counts (per `aui-N` id) and pushes deltas on the existing stream at most once per animation frame. The panel applies them at most every 250ms, so a component that updates at 60 Hz does not re-render the tree 60 times a second.
- `×N` shows from 1 up. Above 9999 it shows `×9999+`, and the exact number is in the row `title`.
- The count badge is **not** interactive. A treeitem must not contain interactive children, and a single click on the row only selects it (lesson 3). This replaces the analysis doc's "click the count to clear".
- `Clear counts` (tree pane toolbar, `.tool-btn`) resets every count in the hook and in the UI. It is `aria-disabled` while all counts are 0. The live region says "Update counts cleared".
- Selecting, searching and expanding work exactly as without the feature. Search does not match `×N` text.

### 3.3 Page overlay
- The flash layer is a **second** overlay host, `<au-devtools-updates>`, appended to `document.documentElement` on first use. It is needed because the OHR host *is* the hover box (`display:none` when hidden). It has `all:initial`, then `position:fixed; inset:0; pointer-events:none; z-index:2147483646` (one below the hover host, so the hover box draws on top), `aria-hidden="true"`, and a closed shadow root with all CSS inside. It is removed when the setting is turned off. The page's own elements are never changed.
- Coalescing: the patched `updateTarget` only records `owner → count` in a Map and schedules one `requestAnimationFrame`. That frame reads rects and draws boxes. No layout read happens inside `updateTarget`.
- Cap: 50 boxes per frame, largest-count first. Updates beyond that are counted but not drawn. shortcut: the cap hides flashes on very busy pages; upgrade to a heat-map tint if users ask.
- No scroll or resize listeners. A box lives at most 600ms and is not repositioned.
- Owner lookup follows the spike: a WeakMap filled during the tree walk, and for bindings created later the field whose value has the root controller's constructor, cached on first hit. Owner state must be 2 (activated). Then walk `parent` up to the nearest custom element (§1). The message-bus tab reuses this map (roadmap item 7), so it lives in one hook module.

### 3.4 Test seam
The overlay root is closed, so tests cannot look inside it. The hook exposes the read-only method `getUpdateFlashes(): Array<{ componentId, name, count, rect }>`, which lists the boxes currently drawn. Playwright asserts with it and with `page.locator('au-devtools-updates')`.

## 4. Keyboard shortcuts

| Keys | Action | Scope |
|---|---|---|
| `Alt+U` | Toggle "Flash components on update" | panel and sidebar, focus anywhere in the visible surface |

- Registered in the shell's existing capture-phase `keydown` listener (`devtools-shell.ts`, next to `Alt+P` / `Alt+H`). That listener sits on the surface window, so the shortcut works wherever focus is in the panel or pane (lesson 2). Matching uses `event.code === 'KeyU'` with no Ctrl, Meta or Shift, so it works on macOS, where Option+U is a dead key.
- Clash check:
  - Existing extension shortcuts: Alt+P/H/E/O/S/C, Ctrl+[ / ], Ctrl/Cmd+F/E/K, Ctrl+L, Shift+R, Alt+Enter, 1 to 4. `U` is unused.
  - Chrome on Windows/Linux uses Alt+D/E/F, Alt+Home, Alt+Left/Right and Alt+Shift+(A/B/I/T). DevTools uses Ctrl+Shift+(C/P/I/J/M/D), Ctrl+[ / ], F8 and Ctrl+'. None is Alt+U.
  - The shortcut fires only inside the extension's document. The page never sees it.
- `Clear counts` gets no shortcut. It is a mouse and Tab target, and a rare action.
- Show the shortcut in the checkbox hint "(Alt+U)" and in `aria-keyshortcuts="Alt+U"` on the checkbox. Add a row to the user-guide shortcut table.

## 5. Accessibility

- The checkbox is a native `<input type=checkbox>` inside a `<label>`. The hint is linked with `aria-describedby`. When unavailable it uses `aria-disabled` (not `disabled`), so the reason stays readable.
- Live region (one per surface, DC §6), polite: "Update highlighting on", "Update highlighting off", "Update counts cleared". Individual updates are **never** announced.
- Tree rows: the count goes into the row `aria-label` ("counter, updated 2 times"). The visual `×N` badge is `aria-hidden` like the other badges (CCT §1). The label refreshes at the same 250ms cadence as the badge, so the same text is not announced on every frame.
- Nothing depends on colour: the count is text, and the colour change to `--accent-text` only adds to it. `--accent-text` reaches 4.5:1 on `--bg` and on `--bg-selected` in both themes, so the badge stays readable on the selected row.
- Flashing: the boxes are outlines with no fill. At most one box per component is visible, and a busy component shows a steady outline rather than a strobe, because the timer restarts and does not toggle. This keeps it under the WCAG 2.3.1 limit of three flashes per second. Reduced motion removes the fade (§2.2).
- Forced colours: in the updates shadow CSS, `@media (forced-colors: active)` sets the border to `Highlight` and the label to `Canvas` / `CanvasText`, as in OHR.
- The overlay host is `aria-hidden`, cannot be focused, and has `pointer-events:none`. It never takes page focus or clicks.

## 6. Design constraints (binding for this change)

- Preference: `PREF_UPDATE_HIGHLIGHT = 'au-devtools.updateHighlight'` in `src/sidebar/preferences.ts`, default `false`, read and written via `readPref` / `writePref` / `parseBoolean`. The shell syncs it across surfaces through the existing `storage` listener (`syncSetting`): add the key there.
- Settings UI: one more `<label class="setting">` in `settings-popover.html`, emitting `'updateHighlight'` the way `highlight` does. The only new CSS is `.setting-hint` (`--text-muted`, `--size-code`, left padding aligned with the checkbox text) in `sidebar-app.css`. There is no new component.
- Tree: `tree-view` keeps its template. The count is one more entry in `row.badges` (`.node-kind`). The pulse uses a modifier class `node-kind recent`, coloured `--accent-text`, which the view-model sets per row as a getter or map, never as a template call (CLAUDE.md). Badge priority at narrow widths is a container query in `sidebar-app.css`.
- `Clear counts`: `.tool-btn` in the Components tree toolbar, `aria-disabled` when every count is 0, with text that collapses through a container query.
- Errors use the `.notice-error` / `state-notice` pattern. `property-list` is not touched.
- Tokens only on the DevTools side: `--text-muted`, `--accent-text`, `--accent` (focus), `--danger` (via `.notice-error`). Page side: the fixed constants already at the top of `src/hook/overlay.ts`. The update layer imports those constants and adds no new literal colours.
- Only `sidebar-debug-host.ts` (and the panel equivalent) builds the eval strings or touches `chrome.*` (DC §9).

## 7. Tests that encode the requirement

- Playwright, fixture, panel-bridge path:
  1. With the setting on, clicking counter `+` makes `getUpdateFlashes()` contain `counter` (rect equal to counter's host rect ±1px) and not `app`. After 700ms the list is empty.
  2. The `counter` tree row shows `×1`, then `×2` after a second click. The row `aria-label` contains "updated 2 times".
  3. Turning on with the page idle shows no flash and no counts (the first render is not counted). Toggling an `if` on also adds no count.
  4. `Clear counts` resets the badges, and the counter host keeps its `className`, `style` and attribute list.
  5. With the setting off, clicking `+` gives an empty `getUpdateFlashes()` and no `au-devtools-updates` element.
- Playwright, real DevTools over CDP (pattern in `e2e/tests/store-devtools.spec.ts`), one test: focus a non-input element in the Aurelia panel, press `Alt+U`, click `+` in the page, and assert a flash. Then close DevTools and assert that a further click draws no flash (§3.1).
- Fixture build: run test 1 against a `--mode production` build too (spike §13.0), because owner lookup relies on mangled-name-proof code.
- Unit (`bun test`):
  - With the flag off, the patched `updateTarget` makes one flag check and no Map, rAF or owner work (spy).
  - 100 `updateTarget` calls on one owner in one frame give one box and count 100.
  - An owner in state 1 is not counted. A synthetic-view owner is counted on its nearest custom-element ancestor.
  - At most 50 boxes per frame.
  - The `Alt+U` handler toggles the preference, ignores Ctrl/Meta/Shift combinations and does nothing on Aurelia 1.

- Manual, real Chrome (not automatable in Playwright):
  - [ ] With the setting on, switch from the Aurelia panel to Console and click `+`: the counter still flashes.
  - [ ] With OS reduced motion on, the box shows for 600 ms without fading.
  - [ ] With forced colours (Windows High Contrast), the box uses the system Highlight colour.
  - [ ] With the tree pane under 320 px, rows keep `×N` while kind badges hide, and `Clear counts` collapses to `×0`.
  - [ ] With the hover box and a flash on the same component, the 1px filled hover box and the 2px unfilled flash look distinct.

## 8. Open questions

1. Should `×N` also show in the sidebar inspector header ("updated 4×") for the selected element? Proposal: not now. The sidebar has no tree, and the page flash already works there.
2. Should collapsed tree rows show the sum of their hidden descendants' counts (`×12` in `--text-faint`)? Proposal: not now, because it hides which child is hot. Revisit after the first user feedback.
