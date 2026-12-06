# Design

## Layout

```
[● Record] [↻ Reload and profile] [⊘ Clear]   View: [Waterfall] [Ranked]          Recording… 3 s, 2 activities
Activities                      | ✓ Navigation ✓ Components ✓ Hooks ✓ Router hooks ✓ Requests ✓ Templates ✓ Updates  ▨ Waiting   [Zoom in] [Zoom out] [Fit]
Navigation to /users/1, 412 ms  | 0 ms      100       200       300       400
click → addUser(), 9 ms         | ▼ Navigation to /users/1          ████████████████████████████
Other requests (3)              |   ▼ user-detail activate           ██░░░░░░░░░░░░░░░░░░░░██
                                |       loading()                     █░░░░░░░░░░░░░░░░░░░
                                | ─────────────────────────────────────────────────────────
                                | Selected row
                                | user-detail · loading() · 212 ms · own 4.1 ms · waiting 208 ms · started 1 request
                                | [Select in Components] [Open in Sources] [Open in editor] [Show in Timeline]
```

## Decisions

**D1 Bar above the waterfall.** The `toolbar` "Row types" (unchanged buttons and words) and a `group` "Zoom" with Zoom in, Zoom out, Fit sit in one wrapping bar between the view switch and the ruler, in the waterfall column only (the Activities list keeps its full height). The Ranked view has no bar.

**D2 Selected row region.** Directly under the waterfall's scroll area: `<section role="region" aria-label="Selected row">` with the heading "Selected row" (visually small, like section titles), the detail lines (texts unchanged from round 11), then the actions as text buttons in this order: "Select in Components", "Open in Sources", "Open in editor", "Show in Timeline" (activities and navigation rows), "Copy URL" (requests). The waterfall scroll area takes the remaining height, so the region is always visible without scrolling the tab; with no selection it reads "Select a row to see its details." The bottom status line keeps only the recording status.

**D3 Wheel zoom.** `wheel` listener on the waterfall (`passive: false`). With `ctrlKey` or `metaKey`: `preventDefault()`, `zoom = clamp(zoom * 1.25 ** (-deltaY / 100), 1, 64)` (a trackpad pinch arrives as `ctrlKey` wheel with small `deltaY`, so it zooms smoothly), anchored so the time under the pointer stays under the pointer; redraw once per animation frame. Without a modifier: nothing changes, the browser scrolls. `deltaMode` line (1) multiplies `deltaY` by 40.

**D4 Titles.** "Zoom in (+, or Ctrl+wheel)", "Zoom out (-, or Ctrl+wheel)", "Show the whole activity (0)"; on macOS "Cmd+wheel".

**D5 Narrow (< 480 px).** The list stacks above the waterfall as today; the bar wraps; the region stays under the waterfall.

## Copy

"Selected row", "Select a row to see its details.", the titles of D4. All other texts unchanged.
