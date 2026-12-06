## ADDED Requirements

### Requirement: Early events link to the Timeline
When the pane shows the early events note, it SHALL be followed by a link "Show in Timeline" that opens the Aurelia panel on the Timeline tab (`au-devtools:open-panel` with `tab: 'timeline'`). Before sending, the pane SHALL save `timeline` as the panel's tab, so a panel that has not loaded yet starts on it. When the panel cannot be shown, the open-panel link reads "Switch to the Aurelia tab" and "Switch to the Aurelia tab to see the Timeline" is announced. Aurelia 1 and 2.

#### Scenario: Panel starts on the Timeline [e2e]
- **WHEN** the user activates "Show in Timeline" in the real Elements pane and the Aurelia panel is shown
- **THEN** the panel's Timeline tab is selected

#### Scenario: Opens the Timeline [unit]
- **WHEN** the user activates "Show in Timeline"
- **THEN** `openPanel` is called with `tab: 'timeline'` and the panel switches to the Timeline tab on that message
