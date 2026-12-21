## ADDED Requirements

### Requirement: Kind label for every way of selecting
The inspector's kind label SHALL read "template controller" for a selected component that has force info or a built-in template controller name (`if`, `else`, `repeat`, `with`, `switch`, `case`, `default-case`, `promise`, `pending`, `then`, `catch`, `portal`, `virtual-repeat`, `replaceable`), whether it was picked in the Elements panel, the Components tree or the Sources pane; otherwise it SHALL read "custom attribute" or "custom element" from the node type.

#### Scenario: Selected from the tree [unit]
- **WHEN** a `promise` template controller is selected by key and the host reports it as a custom element
- **THEN** the kind label reads "template controller"

#### Scenario: Custom element stays [unit]
- **WHEN** `user-card` is selected by key
- **THEN** the kind label reads "custom element"
