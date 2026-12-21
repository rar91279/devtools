## ADDED Requirements

### Requirement: Built-in template controller Properties start closed
When a built-in template controller is selected, its Properties section SHALL start closed at each selection; the user can open it, and that choice SHALL NOT change the stored open state used for other components.

#### Scenario: Selecting if [unit]
- **WHEN** Properties is stored open and the user selects an `if` template controller
- **THEN** Properties is closed, and selecting `user-card` next shows it open

### Requirement: Binding rows without repeats
A listener binding row SHALL show no mode label. An opened binding detail SHALL show Value, and "Bound no" only when the binding is not bound; it SHALL NOT repeat the type or the mode.

#### Scenario: Listener row [unit]
- **WHEN** the template has `click.trigger="save()"`
- **THEN** its row shows the kind "event" once and no mode label

#### Scenario: Bound binding detail [unit]
- **WHEN** a bound `value.bind` row is opened
- **THEN** the detail shows Value only

### Requirement: Container hierarchy names the component
The container hierarchy's own entry SHALL show the container's owner name, else the selected component's name, and never the word "current".

#### Scenario: No owner name [unit]
- **WHEN** the selected component is `user-card` and its container has no owner name
- **THEN** the entry reads "user-card"
