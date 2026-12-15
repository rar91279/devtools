## Context

`startPicker()` appends a full-viewport `.catcher` div to the overlay's shadow root and adds `mousemove`, `click` and `wheel` (non-passive) listeners through `listen` (`./listen`), plus a capture `keydown` on `window`. Events from inside a shadow root are retargeted to the host and still bubble to `document` and `window`, so page listeners see them. `stopPicker()` removes the catcher, which removes its listeners with it.

Contracts (architecture section 4): no change to hook methods, events or `types.ts`.

## Decisions

### D1 Stop propagation of every press event (finding 1)

One handler `const stop = (event: Event) => event.stopPropagation();` added in `startPicker` for `pointerdown`, `mousedown`, `pointerup` and `mouseup`; `onClick` calls `event.stopPropagation()` next to its `preventDefault()`. The catcher is the target, so stopping at the target keeps the event from reaching `document`/`window` bubble listeners. Page capture listeners on `window`/`document` still run before the target (the platform's order); the audit's case (a dropdown closing on a bubbling document `mousedown`) is a bubble listener, and capture listeners stay a known limit named in Risks. `contextmenu`, `dblclick` and `auxclick` are left out: the audit did not name them and right click is not a pick.

### D2 Wheel scrolls what is under the pointer (finding 6)

`onWheel` takes the element under the pointer as `onMove` does (`document.elementsFromPoint(x, y).find((e) => e !== host)`), walks up (`parentElement`, crossing shadow roots through `getRootNode().host`) to the first element that can scroll in the wheel's direction: `overflow-y` (for `deltaY`) or `overflow-x` (for `deltaX`) is `auto`, `scroll` or `overlay` and `scrollHeight > clientHeight` (or `scrollWidth > clientWidth`); it calls that element's `scrollBy(deltaX, deltaY)`, else `window.scrollBy`. `preventDefault` stays. Each wheel event reads styles only up the ancestor chain of one element; no cache, because a wheel tick is rare compared to a move. `deltaMode` lines/pages stay as today (pixels passed through), the existing behaviour.

## Risks / Trade-offs

- A page listener in the capture phase on `window` or `document` still sees the press before the catcher; stopping it would need a capture listener on `window` that tells picker presses apart, more code for a case nobody reported. The spec names bubble listeners.
- A nested scroller that is already at its end does not hand the wheel to its parent (no scroll chaining); the user moves the pointer out of it.

## Results

- D1 and D2 built as designed in `src/hook/overlay.ts`: one `stop` handler for `pointerdown`, `mousedown`, `pointerup` and `mouseup` on the catcher, `onClick` stops propagation too, and `onWheel` walks up from the element under the pointer (crossing shadow hosts) to the first element that can scroll in the wheel's direction, else `window`. The wheel direction is vertical unless `deltaY` is 0.
- Unit (`tests/hook-overlay.spec.ts`): bubbling `document` listeners for all five press events stay silent and the click still emits `picked`; the wheel scrolls a scrollable `div` and not the window, crosses a shadow root to reach it, and scrolls the window when nothing can scroll. The press test and the two scroller tests failed on the old code.
- E2e (`e2e/tests/overlay.spec.ts`, Aurelia 2): a `document` recorder for the five press events records nothing while a pick inside `counter` emits `picked`; on the old code it recorded all five. The file has no Aurelia 1 picker case, so none was added (the catcher code is version-independent). The wheel has no e2e; the unit tests cover it.
- Guide and Antora picker paragraph reworded (press not received, wheel scrolls what is under the pointer); text only, no screenshot shows it.
- Review fixes: `mousedown` on the catcher is also default-prevented (its own handler), so the focused page element keeps focus and menus that close on `focusout` stay open; unit and e2e (focused `button.increment` keeps focus after the pick) cover it. `<body>` counts as a scroller only when `<html>` is not `overflow: visible` in the wheel direction, so a body whose overflow is handed to the viewport makes the window scroll (it did nothing before) while an app-shell body under `html{overflow:hidden}` still scrolls itself; two unit tests cover both, the first failed before the fix.
