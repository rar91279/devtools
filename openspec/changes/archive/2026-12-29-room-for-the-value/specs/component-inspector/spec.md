## MODIFIED Requirements

### Requirement: Every bindable tells its binding
Each row of the Bindables section SHALL show the mode of its binding after the name, `toView` included, or "not bound" with the title "Default value or a plain attribute" when no binding writes it (user, 2026-12-25). A narrow Sources pane hides these words. Nested rows and other lists SHALL NOT show "not bound".

#### Scenario: Default toView [unit]
- **WHEN** a bindable is bound with `value.bind`
- **THEN** the row shows "toView" with the title "toView: parent → component"

#### Scenario: Plain attribute [unit]
- **WHEN** the page says `highlight="gold"` and the attribute `highlight` is selected
- **THEN** its bindable `color` shows "not bound"

### Requirement: Computed kind in one place
Every Computed row SHALL show its accessor kind ("get", "set" or "get set") as muted text right after the name, or after the value when the row shows one, with the row actions together at the right end, on Aurelia 1 and 2 (hidden in a narrow Sources pane). The actions SHALL be Sources and Editor, then Copy and the row menu of a property row ("More actions", with the same words and shortcuts), all visible only on hover or focus. A row that shows "(…)" SHALL have no Copy.

#### Scenario: Order of the buttons [unit]
- **WHEN** a Computed row shows the value of `total`, and another one shows "(…)"
- **THEN** the first has Sources, Editor, Copy and "More actions" in this order, and the second has no Copy

#### Scenario: Computed row menu [unit]
- **WHEN** the user opens "More actions" on an observed getter without a setter
- **THEN** the menu lists "Log to console", "Log changes to console" and "Pause when it changes", and the row has no eye, pause or console icon

#### Scenario: Getter and setter rows align [e2e]
- **WHEN** the inspector shows `user-card`'s Computed rows `initials` (getter only) and `displayName` (getter and setter) on the v2 fixture
- **THEN** each row's kind text starts within 16 px after the end of its name or value, not at the row actions
