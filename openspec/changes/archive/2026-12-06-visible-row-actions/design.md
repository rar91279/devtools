# Design

## Context

- `property-list.html`: `.row-action` buttons (Watch, Break, Copy, Log) with `opacity: 0` until row hover or focus; editing starts on `dblclick.trigger="beginEdit"` (and Enter/F2 on the focused row); the value's `title` is the value.
- Active Watch/Break toggles stay visible, filled; the section header shows "N watched".
- `stack-trace.html`: one link per frame, title "Open in Sources (Shift+click: open in your editor)".
- Router: double-click on a route prefills Navigate; Shift+Enter in the tree does the same.

## Decisions

**D1 Single click edits.** A click on the value cell of an editable primitive row (string, number, boolean, null, undefined) starts editing; object and array values keep toggling expansion; a click on the key or the row gap only selects. `title` on editable values: "Click to edit". Double-click, Enter and F2 keep working.

**D2 Row buttons.** At most two buttons per row: Copy (unchanged) and "More actions" (`⋯`, `aria-label` "More actions for <key>", `aria-haspopup="menu"`). Both show on row hover and always on the focused row. The menu, in order:
- "Edit value" (editable rows only),
- "Log to console",
- "Log changes to console" (`menuitemcheckbox`, the old Watch; eligible rows only),
- "Pause when it changes" (`menuitemcheckbox`, the old Break; eligible rows only).
Unavailable items are not rendered (round rule); the row's own reasons stay in the existing notices.

**D3 Active badges.** A row with Watch or Break on shows a muted text badge after the value: "logs changes", "pauses on change", or "logs changes, pauses on change". The badge is also the row's `aria-describedby` text. The section header count "N watched" stays.

**D4 Keys.** W and B on the focused row keep toggling and announce as today; `aria-keyshortcuts="W B"` stays.

**D5 Stack frames.** Each frame with a URL shows the `<file>:<line>` link (opens Sources, title "Open in Sources") and a small text button "Editor" (`aria-label` "Open <file> line <line> in editor"). Shift+click keeps working and is not mentioned.

**D6 Use in Navigate.** The route detail toolbar gets "Use in Navigate" after "Select in Components": it copies the route's full path into "Navigate to path" and focuses it. Shift+Enter in the route tree is removed; double-click stays.

## Copy (before -> after)

| Where | Before | After |
|---|---|---|
| Editable value tooltip | the value | "Click to edit" |
| Start editing | double-click | click (double-click, Enter, F2 still work) |
| Row buttons on hover | eye, tag, two squares, `>_` | two squares (Copy), `⋯` (More actions) |
| Row menu | none | "Edit value", "Log to console", "Log changes to console", "Pause when it changes" |
| Active row | filled eye / tag icon | badge "logs changes" / "pauses on change" |
| Stack frame | link, title "Open in Sources (Shift+click: open in your editor)" | link (title "Open in Sources") + "Editor" |
| Router detail | "Select in Components", `{}`, "Open in editor" | + "Use in Navigate" |

## Aurelia 1 and 2

Unchanged eligibility: Watch and Break exist where they exist today. Use in Navigate works on both routers' detail.

## Risks

- Click-to-edit vs selection: covered by unit tests for key click, gap click, object value click.
- Menus inside virtualised lists: the menu closes on scroll and on row recycle.

## Out of scope

Other trees' double-click, deep editing, new row actions.
