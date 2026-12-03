## ADDED Requirements

### Requirement: Alt+Enter opens the focused row
In every tree rendered by the shared tree component, Alt+Enter on the focused row SHALL perform the same "open" action as double-clicking that row, and plain Enter/Space SHALL keep selecting. The key SHALL be handled on the focused tree only, never on `window`, so it does not fire outside the tree and does not take any Chrome or DevTools shortcut. In the panel Components tree, open is Reveal in Elements.

#### Scenario: Alt+Enter equals double click
- **WHEN** a row is focused and the user presses Alt+Enter
- **THEN** the tree's open callback is called once with that row's id and the select callback is not called

#### Scenario: Plain Enter still selects
- **WHEN** a row is focused and the user presses Enter without modifiers
- **THEN** the select callback is called and the open callback is not

#### Scenario: Components tree reveals on Alt+Enter
- **WHEN** a component row in the panel tree is focused and the user presses Alt+Enter
- **THEN** `debugHost.revealInElements(id)` is called once with that row's id, exactly as for a double click

#### Scenario: Alt+Enter outside a tree does nothing
- **WHEN** focus is in the panel search box and the user presses Alt+Enter
- **THEN** no tree open callback is called
