# Spec Delta

## MODIFIED Requirements

### Requirement: Feature tab list
The panel SHALL render one `role=tablist` containing exactly the tabs Components, Timeline, Router, Services, Store and Messaging, in that order (roadmap #2 A1, roadmap #7 `message-bus-tab`), each a `role=tab` controlling a `role=tabpanel` via `aria-controls`/`aria-labelledby`.

#### Scenario: Tabs are rendered
- **WHEN** `panel.html` loads with detection state "detected"
- **THEN** `getByRole('tablist')` contains six tabs with accessible names Components, Timeline, Router, Services, Store, Messaging
- **AND** exactly one tab has `aria-selected="true"`, and by default it is Components

### Requirement: Tab keyboard navigation
The tab list SHALL use automatic activation with roving tabindex: arrow keys move focus and selection together, Home/End go to the first/last tab, and movement wraps at the ends.

#### Scenario: Right and Left arrows move the selection
- **WHEN** focus is on the Components tab and the user presses ArrowRight
- **THEN** the Timeline tab is focused and has `aria-selected="true"`, Components has `aria-selected="false"`
- **AND** pressing ArrowLeft returns focus and selection to Components

#### Scenario: Wrap and Home/End
- **WHEN** focus is on the Messaging tab and the user presses ArrowRight
- **THEN** Components is focused and selected
- **AND** End selects Messaging and Home selects Components

#### Scenario: Single tab stop
- **WHEN** the tab list is rendered
- **THEN** only the selected tab has `tabindex="0"` and the others have `tabindex="-1"`
