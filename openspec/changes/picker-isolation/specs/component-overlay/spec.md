## MODIFIED Requirements

### Requirement: Picker catcher isolates the page
`startPicker()` SHALL add a transparent full-viewport catcher with `pointer-events:auto` and `cursor:crosshair` inside the overlay's shadow root, so page listeners never receive the pointer events. The catcher SHALL stop the propagation of `pointerdown`, `mousedown`, `pointerup`, `mouseup` and `click`, so bubbling listeners on `document` and `window` do not run while picking.

#### Scenario: App click handler does not run
- **WHEN** a Playwright test calls `startPicker()` and clicks a `<button>` inside the fixture `counter` component
- **THEN** the button's own click handler did not run

#### Scenario: Document press listeners do not run [unit]
- **WHEN** a unit test adds bubbling `pointerdown`, `mousedown`, `mouseup` and `click` listeners on `document`, calls `startPicker()` and dispatches those events on the catcher
- **THEN** none of the document listeners ran, and the click still emitted `picked` for the component under the pointer

#### Scenario: Dropdown stays open while picking [e2e]
- **WHEN** a Playwright test adds a `document` `mousedown` listener that records a call, calls `startPicker()` and clicks inside the fixture `counter` component
- **THEN** the listener recorded no call and a `picked` event with the `counter` id is emitted

## ADDED Requirements

### Requirement: Picker wheel scrolls what is under the pointer
The wheel over the catcher SHALL scroll the first scrollable ancestor of the element under the pointer in the wheel's direction, or the window when there is none.

#### Scenario: Wheel scrolls the panel under the pointer [unit]
- **WHEN** `elementsFromPoint` returns an element inside a `div` with `overflow-y:auto` whose content is taller than it, and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** that `div`'s `scrollBy(0, 100)` is called and `window.scrollBy` is not

#### Scenario: Wheel scrolls the window otherwise [unit]
- **WHEN** no ancestor of the element under the pointer can scroll and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** `window.scrollBy(0, 100)` is called
