## MODIFIED Requirements

### Requirement: Single overlay element with a closed shadow root
The hook SHALL draw highlights with exactly one page element, `<au-devtools-overlay>`, appended to `document.documentElement` on first use, except while picking over an open modal dialog (see "Highlight and picker over a modal dialog"). It SHALL have a closed shadow root that holds all overlay CSS and the label. Nothing SHALL be inserted into the page `<head>`.

#### Scenario: Single host with closed shadow root
- **WHEN** a unit test calls `highlight` twice for different ids in happy-dom
- **THEN** `document.querySelectorAll('au-devtools-overlay').length` is 1, its `shadowRoot` property is `null` (closed), and no `<style>` element was added to `document.head`

## ADDED Requirements

### Requirement: Highlight and picker over a modal dialog
Where the page supports popovers, the overlay host SHALL be a manual popover, shown again when the highlighted component changes, so the box is painted above an open modal `<dialog>`. While picking over an open modal dialog, no click SHALL reach the app, and Escape SHALL cancel the picker without closing the dialog. Without `showPopover` the behaviour SHALL be as before. Aurelia 1 and Aurelia 2.

#### Scenario: Pick inside a dialog [e2e]
- **WHEN** the v2 fixture's forms page has its `@aurelia/dialog` modal open, the picker starts and the user clicks the dialog's Close button
- **THEN** `picked` names the dialog's component, the dialog is still open and the host is back under `<html>`

#### Scenario: Escape keeps the dialog [e2e]
- **WHEN** the picker is on over the open modal and Escape is pressed
- **THEN** `picker-cancelled` is emitted and the dialog is still open

#### Scenario: Box above the dialog [e2e]
- **WHEN** a component inside the open modal is highlighted
- **THEN** the overlay host matches `:popover-open` and was shown after the dialog, so its box is painted above it

#### Scenario: No popover support [unit]
- **WHEN** `showPopover` does not exist
- **THEN** highlighting and picking work as before and nothing throws

### Requirement: Overlay host place while picking
While picking, the overlay host SHALL be inside the open modal dialog that takes input, also when that dialog opened after the picker started, and SHALL go back to `document.documentElement` when the picker stops. Without an open modal dialog it SHALL stay under `document.documentElement`. There SHALL never be a second host.

#### Scenario: Dialog opens while picking [unit]
- **WHEN** a modal dialog opens after `startPicker()` and the pointer moves
- **THEN** the same host, with its catcher, is inside that dialog

#### Scenario: Dialog removed while picking [unit]
- **WHEN** the page removes the dialog that holds the host and the pointer moves
- **THEN** there is one overlay host under `<html>` with the catcher, and a click still picks
