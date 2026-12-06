## ADDED Requirements

### Requirement: Legend and zoom above the waterfall
Above the waterfall and below the toolbar, one bar SHALL hold the `toolbar` "Row types" (`aria-pressed` buttons with a colour swatch and the words Navigation, Components, Hooks, Router hooks, Requests, Templates and Updates, on by default with "✓" before the word, and a non-interactive "Waiting" key) and the buttons "Zoom in", "Zoom out" and "Fit". Turning a type off SHALL hide those rows and show their children under the nearest shown ancestor.

#### Scenario: Order [unit]
- **WHEN** a profile is shown in the Waterfall view
- **THEN** in DOM order the "Row types" toolbar and "Zoom in" come before the tree "Waterfall"

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

### Requirement: Waterfall zoom with buttons, keys and wheel
"Zoom in", "Zoom out" and "Fit", and the keys `+`, `-` and `0` in the waterfall, SHALL zoom by 2 around the selected row, at most 64 times, and back to the whole activity. A `wheel` event with Ctrl (Cmd on macOS) SHALL zoom by `1.25 ** (-deltaY / 100)` around the time under the pointer and prevent scrolling; a wheel event without the modifier SHALL scroll and not zoom. The titles SHALL be "Zoom in (+, or Ctrl+wheel)", "Zoom out (-, or Ctrl+wheel)" and "Show the whole activity (0)".

#### Scenario: Ctrl+wheel [unit]
- **WHEN** a `wheel` event with `ctrlKey` and `deltaY` -100 happens over the 300 ms mark
- **THEN** the zoom is 1.25 times larger, the 300 ms mark stays under the pointer within 1 px and `preventDefault` was called

#### Scenario: Plain wheel [unit]
- **WHEN** a `wheel` event without modifier happens
- **THEN** the zoom is unchanged and `preventDefault` was not called

#### Scenario: Fit [unit]
- **WHEN** the user presses Zoom in twice and then Fit
- **THEN** the axis shows the whole activity and the selected row is in view

### Requirement: Selected row details under the waterfall
Directly under the waterfall a region "Selected row" SHALL show the selected row's detail lines and its actions in the order "Select in Components", "Open in Sources", "Open in editor", "Show in Timeline", "Copy URL" (each only where it applies). It SHALL stay visible without scrolling the tab, and without a selection read "Select a row to see its details."

#### Scenario: Visible at once [e2e]
- **WHEN** the user records a click on `+`, stops, and the panel is 800 × 600 px
- **THEN** the region "Selected row" is inside the viewport and has "Select in Components"

## REMOVED Requirements

### Requirement: Row types legend
**Reason**: Replaced by "Legend and zoom above the waterfall" (moved above the waterfall).
**Migration**: None.

### Requirement: Waterfall zoom
**Reason**: Replaced by "Waterfall zoom with buttons, keys and wheel".
**Migration**: None.
