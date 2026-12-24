## ADDED Requirements

### Requirement: Forced colours
With forced colours every icon, the active tab, and every pressed switch or button SHALL differ from their ground by a system colour. No state SHALL be told by a background or border colour that forced colours remove.

#### Scenario: Icons [e2e]
- **WHEN** the panel renders with `forcedColors: 'active'`
- **THEN** the icon of "Clear" has another colour than its button

#### Scenario: Active tab and pressed chip [e2e]
- **WHEN** the Timeline is active with its Errors chip off
- **THEN** the Timeline tab and the pressed chips differ from the others by outline or border
