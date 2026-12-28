## MODIFIED Requirements

### Requirement: Picker click and cancel
On click the picker SHALL record the picked `componentId`, call the injected push `emit('picked', { componentId, shift })`, where `shift` says whether Shift was held, and stop. Escape (a capture `keydown` listener on `window`, registered only while picking) and `stopPicker()` SHALL stop without recording a pick. Stopping SHALL remove the catcher, the key listener and the box. `getPickedComponentId()` SHALL return the last picked id once and then `null`.

#### Scenario: Click picks the nearest component
- **WHEN** a Playwright test calls `startPicker()` and clicks inside the fixture `counter` component
- **THEN** a `picked` event with the `counter` id is emitted (or `getPickedComponentId()` returns it once) and the catcher is removed

#### Scenario: Escape cancels
- **WHEN** a Playwright test calls `startPicker()` and presses Escape on the page
- **THEN** no `picked` event is emitted, `getPickedComponentId()` returns `null`, and `au-devtools-overlay` is hidden

#### Scenario: Escape tells the UI the picker stopped
- **WHEN** the UI picker is active and Escape is pressed on the page
- **THEN** the picker stops, a `picker-cancelled` event with an empty payload is emitted, and the UI un-presses its pick button

#### Scenario: stopPicker hides everything
- **WHEN** `stopPicker()` is called while picking
- **THEN** the catcher is gone, `au-devtools-overlay` has no bounding box, and pointer events reach the page again
