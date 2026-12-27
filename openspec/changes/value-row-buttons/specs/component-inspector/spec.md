## MODIFIED Requirements

### Requirement: Computed kind in one place
Every Computed row SHALL show its accessor kind ("get", "set" or "get set") as muted text right after the name, or after the value when the row shows one, with the row actions together at the right end, on both surfaces and Aurelia 1 and 2. The actions SHALL be Sources and Editor, then Copy and the row menu of a property row ("More actions", with the same words and shortcuts), all visible only on hover or focus. A row that shows "(…)" SHALL have no Copy.

#### Scenario: Computed row menu [unit]
- **WHEN** the user opens "More actions" on an observed getter without a setter
- **THEN** the menu lists "Log to console", "Log changes to console" and "Pause when it changes", and the row has no eye, pause or console icon

#### Scenario: Getter and setter rows align [e2e]
- **WHEN** the inspector shows `user-card`'s Computed rows `initials` (getter only) and `displayName` (getter and setter) on the v2 fixture
- **THEN** each row's kind text starts within 16 px after the end of its name or value, not at the row actions
