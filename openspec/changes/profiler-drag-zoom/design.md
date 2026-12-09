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
