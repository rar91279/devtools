## ADDED Requirements

### Requirement: Pick only while detected
The Pick button SHALL be rendered in the panel and the Elements pane only while an Aurelia app is detected; while it is not rendered, Alt+P SHALL do nothing and announce nothing.

#### Scenario: Page without Aurelia [unit]
- **WHEN** the detection state is `not-found`
- **THEN** no "Pick a component on the page" button exists in either shell
