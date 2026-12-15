## MODIFIED Requirements

### Requirement: Picker catcher isolates the page
`startPicker()` SHALL add a transparent full-viewport catcher with `pointer-events:auto` and `cursor:crosshair` inside the overlay's shadow root, so page listeners never receive the pointer events. The catcher SHALL stop the propagation of `pointerdown`, `mousedown`, `pointerup`, `mouseup` and `click`, so bubbling listeners on `document` and `window` do not run while picking. It SHALL also cancel the default action of `mousedown`, so the focused page element keeps focus and no `blur` or `focusout` fires.

#### Scenario: App click handler does not run
- **WHEN** a Playwright test calls `startPicker()` and clicks a `<button>` inside the fixture `counter` component
- **THEN** the button's own click handler did not run

#### Scenario: Document press listeners do not run [unit]
- **WHEN** a unit test adds bubbling `pointerdown`, `mousedown`, `mouseup` and `click` listeners on `document`, calls `startPicker()` and dispatches those events on the catcher
- **THEN** none of the document listeners ran, and the click still emitted `picked` for the component under the pointer

#### Scenario: Dropdown stays open while picking [e2e]
- **WHEN** a Playwright test adds a `document` `mousedown` listener that records a call, calls `startPicker()` and clicks inside the fixture `counter` component
- **THEN** the listener recorded no call and a `picked` event with the `counter` id is emitted

#### Scenario: Focus stays on the page element [unit, e2e]
- **WHEN** a page element has focus, `startPicker()` runs and the user presses on the catcher
- **THEN** the `mousedown` is default-prevented and the element keeps focus after the pick

## ADDED Requirements

### Requirement: Picker wheel scrolls what is under the pointer
The wheel over the catcher SHALL scroll the first scrollable ancestor of the element under the pointer in the wheel's direction, or the window when there is none. `<body>` counts as scrollable only when `<html>` does not have `overflow: visible` in that direction; otherwise body's overflow belongs to the viewport and the window scrolls.

#### Scenario: Wheel scrolls the panel under the pointer [unit]
- **WHEN** `elementsFromPoint` returns an element inside a `div` with `overflow-y:auto` whose content is taller than it, and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** that `div`'s `scrollBy(0, 100)` is called and `window.scrollBy` is not

#### Scenario: Wheel scrolls the window otherwise [unit]
- **WHEN** no ancestor of the element under the pointer can scroll and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** `window.scrollBy(0, 100)` is called

#### Scenario: Body that hands its overflow to the viewport [unit]
- **WHEN** the element under the pointer is `<body>` with `overflow-y:auto` and content taller than it, `<html>` is `overflow-y:visible`, and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** `window.scrollBy(0, 100)` is called and `body.scrollBy` is not

#### Scenario: App-shell body scroller [unit]
- **WHEN** the same body sits under an `<html>` with `overflow-y:hidden`
- **THEN** `body.scrollBy(0, 100)` is called and `window.scrollBy` is not
