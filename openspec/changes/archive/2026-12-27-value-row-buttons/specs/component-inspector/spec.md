## MODIFIED Requirements

### Requirement: Computed kind in one place
Every Computed row SHALL show its accessor kind ("get", "set" or "get set") as muted text right after the name, or after the value when the row shows one, with the row actions together at the right end, on both surfaces and Aurelia 1 and 2. The actions SHALL be Sources and Editor, then Copy and the row menu of a property row ("More actions", with the same words and shortcuts), all visible only on hover or focus. A row that shows "(…)" SHALL have no Copy.

#### Scenario: Order of the buttons [unit]
- **WHEN** a Computed row shows the value of `total`, and another one shows "(…)"
- **THEN** the first has Sources, Editor, Copy and "More actions" in this order, and the second has no Copy

#### Scenario: Computed row menu [unit]
- **WHEN** the user opens "More actions" on an observed getter without a setter
- **THEN** the menu lists "Log to console", "Log changes to console" and "Pause when it changes", and the row has no eye, pause or console icon

#### Scenario: Getter and setter rows align [e2e]
- **WHEN** the inspector shows `user-card`'s Computed rows `initials` (getter only) and `displayName` (getter and setter) on the v2 fixture
- **THEN** each row's kind text starts within 16 px after the end of its name or value, not at the row actions

### Requirement: Getter-only Computed values
A Computed row with only a getter SHALL follow the setter rule: when Aurelia already runs the getter (Aurelia 1 `@computedFrom`, Aurelia 2 an observed accessor or `getObserver`) it SHALL show the value read on section load; otherwise it SHALL show the "(…)" Read button that runs the getter on request. The value SHALL be a property row as that of a setter: an object opens and Copy writes its JSON, but it SHALL NOT be editable. Aurelia 1 and Aurelia 2.

#### Scenario: Observed getter [unit]
- **WHEN** the hook lists a getter-only accessor that Aurelia observes and whose value is 4
- **THEN** the row shows 4 and no Read button

#### Scenario: Unobserved getter [unit]
- **WHEN** the hook lists a getter-only accessor that Aurelia does not run
- **THEN** the row shows the "(…)" Read button and pressing it shows the value

#### Scenario: Copy of an object [unit]
- **WHEN** a getter without a setter returns `{ net: 1, items: [2] }` and the user copies its row
- **THEN** the JSON holds both keys, and the row has no edit
