# UX spec: app-timeline-tab

Owner: UI/UX. Change: `app-timeline-tab` (architecture.md §9, step 4). Binding inputs: `../design-constraints.md` (DC), `../architecture.md` (ARCH). Vue equivalent: Timeline (mouse/keyboard, component events, performance, router layers).

Scope: the **Timeline** tab of the Aurelia panel only. The Elements sidebar gets no timeline (DC §2): the per-component "Timeline" section (`sidebar-app.html` ~L458-500) and its CSS (`.timeline-*`, `.recording-dot` usage in the section header) are removed in this change.

---

## 1. Anatomy

Same shell and split as the Components tab (DC §2.1/2.3): `tab-bar` on top, `split-pane` below. Left pane = event list, right pane = event detail.

```
+----------------------------------------------------------------------------------------+
| [Au] Components  Timeline*  Router  Store                    v2.0.0  [pick][hl][gear]  |  tab bar 26px
+---------------------------------------------------+-+----------------------------------+
| [●Rec][⊘Clear] [Filter events...       ] 128/500  | | click                            |  pane toolbars 26px
| [Events✓][Event bus✓][Lifecycle✓][Navigation✓]    | |                                  |  layer row 26px
+---------------------------------------------------+ +----------------------------------+
| TIME          LAYER  EVENT              COMPONENT | | v Event                          |
| 12:01:03.120  EVT    click              counter   | |     layer      Events            |
| 12:01:03.121  BUS    counter:changed    counter   | |     type       click             |
| 12:01:03.190  NAV    navigation-start   -         | |     time       12:01:03.120      |
| 12:01:03.204  LIFE   activate  4.2ms    user-list | |     target     button.increment  |
|>12:01:03.205  EVT    click              counter  <| |     handler    increment($event) |
| 12:01:03.260  NAV    navigation-end     -         | | v Payload                        |
|                                                   | |     isTrusted  true              |
|                                                   | |     clientX    112               |
|                                                   | | v Component                      |
|                                                   | |     <counter>  [Select in tree ->]|
+---------------------------------------------------+-+----------------------------------+
 left: list, default 60% (more than the tree's 35%: rows are wide), min 280px
```

- **Toolbar (left pane)**: Record toggle, Clear, filter input, count `shown/buffer` (e.g. `128/500`), right-aligned. Count is `--text-muted`, `--size-code`.
- **Layer row**: four toggle chips, `aria-pressed`. Off = text `--text-muted`, no fill. On = text `--text`, `--bg-active` fill, 2px bottom border in the layer colour. Each chip shows its count when > 0: `Events 42`.
- **List columns**: time (fixed 84px, `--font-code`), layer tag (fixed 36px, 3-4 letter text tag), title (flex, ellipsis), duration (only lifecycle, right-aligned, `--font-code`, `--text-muted`), component (fixed ~30%, ellipsis, `title` = full name). Header row is sticky, 20px, `--bg-toolbar`.
- **Detail (right pane)**: three collapsible sections in the same style as inspector sections (`.section-header`, `.disclosure`): **Event** (fixed fields), **Payload** (property-list), **Component** (link). Sections use the inspector's existing collapse state mechanism; default all open.

Row content per layer (title = `TimelineRow.title`):

| Layer | Tag | Title example | Event-section fields | Payload |
|---|---|---|---|---|
| Events (`ListenerBinding`) | `EVT` | `click`, `input` | type, target (`tag#id.class`, max 60 chars), handler expression, modifiers (`prevent`, `capture`, ...) | sanitized event: `isTrusted`, `key`, `clientX/Y`, `target.value` etc. |
| Event bus (`EventAggregator.publish`) | `BUS` | channel string or message `constructor.name` | channel, subscriber count | published data |
| Lifecycle (Controller activate/deactivate) | `LIFE` | `activate`, `deactivate` | hook, duration (ms, 1 decimal), parent component | none (section hidden) |
| Navigation | `NAV` | `navigation-start`, `-end`, `-cancel`, `-error` | instructions, trigger, id, error | `RouterNavigationEvent` |

Duration display: `< 1ms` shows `<1 ms`; `>= 16ms` gets `--warn` text (add `--warn` token for both themes per DC §3; light `#b06000`, dark `#fdd663`, both AA on `--bg`). Errors (`navigation-error`) get `--danger` title text and an `!` glyph, never colour alone.

## 2. States

All states are inside the Timeline tab panel; detecting / not-detected / extension-reloaded are owned by the panel shell (DC §7).

### 2.1 Empty, not recording (first open)

```
+---------------------------------------------------+-+--------------------------+
| [○Rec][⊘Clear] [Filter events...       ]    0/500 | |                          |
| [Events✓][Event bus✓][Lifecycle✓][Navigation✓]    | |                          |
+---------------------------------------------------+ |  Select an event to see  |
|                                                   | |  its details.            |
|   Press Record (Ctrl+E) to capture events,        | |                          |
|   event bus messages, lifecycle and navigation.   | |                          |
+---------------------------------------------------+-+--------------------------+
```
`.empty` text, Clear disabled, filter enabled (harmless).

### 2.2 Empty, recording

```
| [●Rec][⊘Clear] [Filter events...       ]    0/500 |
|   Recording. Interact with the page.              |
```
Record button: `aria-pressed=true`, label "Stop recording", red dot `.recording-dot` (`--danger`, existing pulse guarded by reduced-motion). The **Timeline tab label** in the tab bar also shows the dot while recording, so recording is visible from other tabs.

### 2.3 Filter / layers hide everything

```
|   No events match "foo" in the selected layers. [Clear filter]   |
```
If all four layers are off: `All layers are off.` + `[Show all]`. Both are `.empty.small` with a `.text-btn`.

### 2.4 Loading (catch-up on panel show)

On `onShown` the UI calls `getTimeline(sinceSeq)` (ARCH §5). While pending: keep existing rows, dim list to 60%, thin 2px `--accent` progress bar under the toolbar (DC §7). No spinner. First-ever load with no rows: list shows nothing for 300ms, then `Loading events...` `.empty.small`.

### 2.5 Error

`configureTimeline` / `getTimeline` / `clearTimeline` return `{ error }` (ARCH §4.1):

```
| [○Rec][⊘Clear] [Filter events...       ]  128/500 |
| ! Could not start recording: <message>   [Retry]  |   .notice-error, role=alert, inline under toolbar
| 12:01:03.120  EVT  click   counter                |   existing rows stay
```
The Record toggle reverts to the hook's real state (never shows "recording" when the hook says no). Retry repeats the failed call.

### 2.6 Dropped / buffer full

When `dropped > 0` or a `seq` gap is seen, a one-line `.empty.small` banner at the **top** of the list: `312 older events dropped (buffer 500). [Change buffer size]` (button opens settings, focuses the buffer field). If the selected row was dropped, the detail shows `This event was dropped from the buffer.` and the selection clears on next click.

### 2.7 Partial: Aurelia 1

Events, Event bus and Lifecycle chips are `disabled` with `title="Not supported in Aurelia 1"`; one `.empty.small` line under the chips: `Aurelia 1: only Navigation is recorded.` (ARCH §7).

### 2.8 Stale component link

If `componentId` no longer resolves (component detached), the link is rendered as plain text `<counter> (detached)` in `--text-muted`, not a button. Checked lazily on detail open, not per row.

### 2.9 Narrow (< 720px pane width, container query): stacked

```
+--------------------------------------------+
| [Au] Components Timeline● Router [⋯]       |
+--------------------------------------------+
| [●][⊘] [Filter...              ]  128/500  |   Rec/Clear icon-only, aria-label kept
| [EVT✓][BUS✓][LIFE✓][NAV✓]                  |   chips use tags instead of names
| 12:01:03.120 EVT click        counter      |
|>12:01:03.205 EVT click        counter     <|   component column hides < 400px
+=================== splitter ===============+
| v Event                                    |
|     type    click   target  button.incr... |
| v Payload ...                              |
+--------------------------------------------+
```
- `< 720px`: split becomes vertical (list 55% height, min 96px), per DC §2.2.
- `< 480px`: toolbar buttons icon-only, chip labels become tags, count hides.
- `< 400px`: component column hides (still in detail); time column shows `ss.mmm` only (full time in `title`).
- No horizontal page scroll. Title and component ellipsize.

## 3. Interaction

- **Record** toggles `configureTimeline({ recording, layers, bufferSize })`. Record does not clear; Clear does not stop.
- **Clear** calls `clearTimeline()`, empties the list, clears selection, resets dropped counter. No confirmation (DevTools norm; undo is not needed for diagnostic data).
- **Layer chips** are both a capture filter and a view filter: toggling calls `configureTimeline` with the new `layers` (unpatched layers cost nothing on the page) and hides existing rows of that layer. Persist chip state in settings `localStorage` (try/catch, default all on).
- **Filter**: case-insensitive substring over title, component name, target and channel. Debounce 150ms (DC §5). Escape clears, second Escape blurs. Filter is view-only; capture is unaffected.
- **Auto-scroll**: newest row at bottom. If the list is scrolled to the bottom (within 1 row), it sticks to the bottom on new rows; if the user scrolled up, it stays put and a `N new` pill (`.text-btn`, bottom-right of the list) jumps to the bottom. Selecting a row disables stick-to-bottom until the user scrolls back down.
- **Row select** (click / Enter / Space): selects one row, shows detail. Selection key is `TimelineRow.id`, survives new rows and filter changes (if filtered out, detail stays, row is just hidden).
- **Hover / focus a row with a `componentId`**: page overlay highlight via `highlight({ componentId })` (DC §5); cleared on leave/blur and when the tab hides. Respects the `hl` toggle.
- **Component link** (detail, and the component cell on row double-click): switches to the Components tab, selects `componentId` in the tree, reveals it, moves focus to the tree row. Uses the same selection path as the tree (ARCH §5.1), so "follow selection" also reveals it in Elements.
- **Copy**: payload rows use property-list's existing copy action. Row context: `Ctrl/Cmd+C` on a focused row copies `time layer title component` as one tab-separated line.
- **Buffer size** lives only in settings (gear), default 500, range 50-5000, step 50. Changing it re-sends `configureTimeline`; oldest rows are dropped first when shrinking.

## 4. Keyboard

Shortcuts are active only when focus is inside the Timeline tab panel (never global, never when typing in the filter except Escape).

| Key | Action |
|---|---|
| `Ctrl/Cmd+E` | Toggle recording (matches Chrome Performance panel) |
| `Ctrl+L` | Clear (matches Console) |
| `Ctrl/Cmd+F` | Focus filter (DC §5) |
| `Up` / `Down` | Previous / next visible row (selects and shows detail) |
| `Home` / `End` | First / last visible row; `End` also re-enables stick-to-bottom |
| `PageUp` / `PageDown` | Move by visible page |
| `Enter` | On a row: move focus to the detail pane's first section. In detail: activate focused control |
| `Alt+Enter` | Go to component (same as the link) |
| `Escape` | In detail: back to the selected row. In filter: clear, then blur |
| `1`-`4` (on the list) | Toggle layer Events / Event bus / Lifecycle / Navigation |
| `F6` / splitter keys | Move between panes / resize (DC §6) |

Tab order: Record, Clear, filter, chips (one tab stop for the chip group, Left/Right between chips), list (one tab stop), detail.

## 5. Accessibility

- List: `role=grid` would over-promise; use `role=listbox` with `aria-label="Timeline events"`, rows `role=option` with `aria-selected`, roving tabindex (one row `tabindex=0`). Each option's accessible name is built explicitly: `"12:01:03.120, Events, click, counter"` via `aria-label` (columns are visual only).
- Column header row is `aria-hidden="true"` (visual aid; names already carry the info).
- Layer is never conveyed by colour alone: text tag `EVT/BUS/LIFE/NAV` always present.
- Record: `<button aria-pressed>` with `aria-label` "Start recording" / "Stop recording"; Clear `aria-label="Clear timeline"`; icons `aria-hidden`.
- Chips: `role=toolbar aria-label="Layers"` containing `aria-pressed` buttons; disabled v1 chips use `aria-disabled=true` + `title` so they stay focusable and explain why.
- Live region (the shell's single polite region, DC §6): announce "Recording started", "Recording stopped", "Timeline cleared", "N events dropped". **Do not** announce each new row.
- Errors `role=alert`. Detail pane `role=region aria-label="Event detail"`.
- Focus ring: existing 2px magenta `:focus-visible` on rows, chips, links. Selected + focused row shows both `--bg-selected` and the ring.
- Reduced motion: recording dot pulse off; auto-scroll uses instant `scrollTop`, never smooth.
- Contrast: time, duration and count use `--text-muted` (AA), never `--text-faint`.

## 6. Design constraints for implementation

**Tokens (from `tokens.css`, no literals in component CSS):**
- Surfaces: `--bg`, `--bg-toolbar` (toolbars, header row), `--bg-hover`, `--bg-active` (chips on), `--bg-selected` (selected row), `--divider` / `--divider-soft` (row separators: `--divider-soft`).
- Text: `--text`, `--text-muted`; `--accent-text` for the component link; `--danger` for errors and the recording dot; new `--warn` for slow lifecycle.
- Layer colours: add four alias tokens in `tokens.css`, both themes, pointing at existing values so no new colours enter the palette:
  `--layer-events: var(--accent)`, `--layer-bus: var(--syntax-tag)`, `--layer-lifecycle: var(--syntax-attr)`, `--layer-nav: var(--syntax-number)`. Used only for the 2px left border of rows and chip underline (decorative, 3:1 not required since the text tag carries meaning). This replaces today's `.timeline-event.mode-*` rules that reference `--syntax-number` directly.
- Size: `--row` 20px for rows/header, 26px toolbars, `--size-code` for time/duration/count/tags, `--size-ui` for titles, `--radius` 2px on chips. No shadows except the `N new` pill (popover-level).

**Component reuse:**
- `split-pane`, `tab-bar`, `state-notice` from the panel shell; do not fork.
- Detail sections reuse inspector section markup/classes (`.section-header`, `.disclosure`, `.section-body`).
- **Payload uses `<property-list>`** with `editable.bind="false"`, `copyable.bind="true"`, `owner.bind="null"`. `property-list` takes `Property[]`; add one small `toProperties(value: unknown): Property[]` helper in `src/sidebar/format.ts` (top-level keys -> `{ name, value, type }`, `canExpand: false`; nested objects render via existing `formatValue` / `formatExpandedValue`). No page round-trip for expansion: the payload is already sanitized JSON.
- The Event section's fixed fields (type, target, handler, duration...) also go through `toProperties` + `property-list`, so the detail is one visual style.
- Time formatting: existing `formatTimestamp` in `format.ts`. Do not add another.
- Record/Clear: existing `.text-btn` / `.text-btn.recording` styles and `.recording-dot`; move them from the removed sidebar section to the tab's CSS or `tokens.css`-level shared styles, do not duplicate.
- Empty/error: existing `.empty`, `.empty.small`, `.notice-error`.

**Not in scope (skip):** flame/track graph view (Vue's swimlanes), row grouping, export of timeline, time-range selection, virtualisation (ARCH §6: 500 rows rendered as DOM is acceptable; revisit if buffer > 1000 feels slow).

## 7. Acceptance mapping (for the e2e / unit authors)

| Acceptance criterion | UX check |
|---|---|
| Record, clear, filter, four layer toggles | Roles: `button[aria-pressed]` "Start recording", `button` "Clear timeline", `input` filter (`aria-label="Filter events"`), `role=toolbar[name=Layers]` with 4 `aria-pressed` buttons named Events / Event bus / Lifecycle / Navigation |
| Click on fixture counter logs a row linked to `counter` (production build) | `role=option` whose name contains `Events, click, counter`; detail region shows `type`, `target`, payload rows; activating the `counter` link makes the Components tab `aria-selected=true` and the `counter` treeitem `aria-selected=true` and focused |
| Prototype patches, flag-only when off | No UX surface (unit test, ARCH §6) |
| Buffer cap (default 500), oldest dropped | Count shows `500/500`; dropped banner text; first row is not the first event recorded |
| Timeline removed from per-component inspector | `sidebar.html`: no section header named "Timeline"; panel Components inspector: same |
