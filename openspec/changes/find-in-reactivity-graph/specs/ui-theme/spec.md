## MODIFIED Requirements

### Requirement: Filter field text
A search row's "Clear text" (×) button SHALL show only while the field has text. Placeholders SHALL name what they filter ("Filter events", "Filter services", "Filter messages", "Filter channels and signals", "Filter properties", "Filter actions"), except "Find route" in the Router, "Find in graph" in the reactivity graph and "Find component" in the Components tab and the sidebar, where Enter steps through matches. Accessible names SHALL stay specific (for example "Filter events").

#### Scenario: Clear control
- **WHEN** the Timeline filter is empty and the user types `click`
- **THEN** "Clear text" appears, and the field's placeholder is "Filter events"
