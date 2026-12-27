## MODIFIED Requirements

### Requirement: Toggle error reverts
When the page call fails (no hook, or the hook returns `{ error }`), the checkbox SHALL revert to the page's real state, a `role=alert` line with the message SHALL replace the help line, and the stored value SHALL NOT be written. The error line SHALL clear on the next successful toggle or when the dialog closes.

#### Scenario: Hook rejects the flag
- **WHEN** the user checks the box and the debug host resolves `{ error: 'The page did not answer. Reload the page.' }`
- **THEN** the checkbox is unchecked, an alert says "The page did not answer. Reload the page.", and `au-devtools.performanceTrack` is unchanged ([unit])

#### Scenario: Error clears on close
- **WHEN** the error line is shown and the user presses Escape
- **THEN** reopening the dialog shows the help line and no alert ([unit])
