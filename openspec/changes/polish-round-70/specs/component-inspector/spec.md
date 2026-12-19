## ADDED Requirements

### Requirement: Computed kind in one place
Every Computed row SHALL show its accessor kind ("get", "set" or "get set") as muted text right after the name, or after the value when the row shows one, with the row actions at the right end, on both surfaces and Aurelia 1 and 2.

#### Scenario: Getter and setter rows align [e2e]
- **WHEN** the inspector shows `user-card`'s Computed rows `initials` (getter only) and `displayName` (getter and setter) on the v2 fixture
- **THEN** each row's kind text starts within 16 px after the end of its name or value, not at the row actions
