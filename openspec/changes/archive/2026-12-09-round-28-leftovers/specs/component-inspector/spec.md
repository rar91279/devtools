## ADDED Requirements

### Requirement: Star button keeps the header height
The inspector header's Star button SHALL NOT make the title line taller than it is without the button, in the panel and the Elements pane, and SHALL keep its visible focus ring.

#### Scenario: Title line height [e2e]
- **WHEN** the user selects `user-card` on either fixture in the panel or the Elements pane
- **THEN** the title line's height is at most its height without the Star button plus 0.5px, and the focused button has an outline the header does not clip

### Requirement: Computed names on one column
Every Computed row's name SHALL start on the same column; a row that can expand SHALL draw its disclosure in the gutter that leaf rows keep empty, and its children SHALL stay one 12px step right of its name.

#### Scenario: Setter name aligned [e2e]
- **WHEN** the user opens Computed for `user-card` on either fixture
- **THEN** the name of the setter row `contact` starts within 1px of the name of a leaf getter row

### Requirement: Aurelia 1 Parent.of dependency in real DevTools
On Aurelia 1, an Injected row for a `Parent.of(Key)` dependency SHALL say that the value comes from the parent container, even when the component's own container registers the key.

#### Scenario: Parent.of row [e2e]
- **WHEN** the user selects `service-scope` on the Aurelia 1 fixture and opens Dependency injection
- **THEN** the `Parent.of(EventAggregator)` row says the value comes from the parent container (Root), not from `service-scope`
