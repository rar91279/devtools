# Design

## Context

HEAD `23dcbff1` (names binding, lines not). `profiler-waterfall.ts`: `MAX_ZOOM` 64 (:7), wheel listener added/removed (:51, :55), `zoomIn` (:158), keys (:172), `onWheel` (:218) → `applyWheelZoom` (keeps the time under the pointer fixed) → `setZoom`. The ruler track is `<span class="wf-track" ref="ruler">` inside `.wf-ruler` (`profiler-waterfall.html:21-23`, `aria-hidden="true"`). Bars are laid out in percentages of a track widened by `--wf-zoom`.

## Decisions

**D1 Pointer.** `pointerdown` on `ruler` (primary button) starts a drag and calls `setPointerCapture`; `pointermove` updates the band; `pointerup` applies; `keydown` Escape during a drag cancels; `lostpointercapture` cancels. Listeners added and removed with the wheel listener.

**D2 Band.** Two CSS custom properties on the grid element, `--wf-band-start` and `--wf-band-width` (fractions of the full track as percentages), set from code; a `.wf-band` element in the ruler shows only while dragging (`dragging` boolean bound with `show.bind`). Colour: the accent token at low opacity from `tokens.css`. Cleared on release and cancel.

**D3 Math.** With track fraction `a` and `b` (`a < b`) of the full (zoomed) track: new zoom = `min(MAX_ZOOM, 1 / (b - a))` (fractions of the full track do not depend on the zoom); scrollLeft = `a * newTrackWidth`. A drag over a quarter of the visible track at zoom 32 asks for 128 and stops at 64. Same helpers as `applyWheelZoom`, through `setZoom`. A drag under 4 px of pointer travel changes nothing.

**D4 Title.** The ruler gets `title="Drag to zoom to a range"`. The ruler stays `aria-hidden`; zoom stays reachable by the buttons and `+`/`-`/`0` keys, so no accessibility loss.

No `types.ts` change; architecture §4 contracts unchanged.

## Risks

Low. Pointer capture on a scrolled element: the unit test drives synthetic pointer events with fixed rects; the e2e uses the mouse after `scrollIntoViewIfNeeded`.

## Findings

- D2 as built: the band's place is two template bindings (`bandLeft`, `bandWidth`, percentages of the full track) on a `.wf-band` span inside the ruler track, shown with `show.bind="dragging"`, not custom properties on the grid. Same cost, and the unit test reads the band's own `left`/`width`.
- D3 as built: the drop applies like `applyWheelZoom` (sets `zoom`, writes `--wf-zoom` on the grid at once, then `scrollLeft = a * (rect.width / zoom) * newZoom`), not through `setZoom`, because `setZoom` scrolls the selected bar into view on the next tick and would undo the scroll to the range start.
- Esc is caught on `document` in the capture phase only while a drag runs, so it cancels even when focus is outside the waterfall; pointer listeners other than `pointerdown` are added on drag start and removed on end, cancel and detach.
- The band is the accent at 20% (`color-mix`) with accent edges; in forced colours it is a Highlight outline. The ruler track shows a `col-resize` cursor and has `user-select: none`.
- The resize e2e changes the DevTools window size with `Emulation.setDeviceMetricsOverride` on the DevTools front end (640 px wide) and compares each bar's left and width as a share of its track; bars at their 2 px minimum width are only compared by left.
