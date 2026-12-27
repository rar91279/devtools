## MODIFIED Requirements

### Requirement: Tab-scoped keyboard shortcuts
While the Messaging tab is visible, with focus anywhere in the panel, Ctrl/Cmd+F SHALL focus the filter of the shown sub-tab. In Subscribers, Alt+O, Alt+C and Alt+L SHALL run Open in Sources, Select in Components and Log on the selected listener; in Messages, Alt+L SHALL log the selected message's payload. They SHALL press the buttons as "A key presses the visible button" says: when the tab is hidden or the button is not shown the key SHALL do nothing and not be prevented.

#### Scenario: Alt+C with focus on the tab bar (panel e2e)
- **GIVEN** an owned `refresh` listener is selected and focus is on the tab bar
- **WHEN** the user presses Alt+C
- **THEN** the Components tab shows the owner selected

#### Scenario: Hidden tab ignores keys (unit)
- **GIVEN** the Messaging tab is hidden
- **WHEN** Alt+O is pressed
- **THEN** no source call is made and the event is not prevented
