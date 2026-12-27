## ADDED Requirements

### Requirement: Shown values follow the page
While the inspector is shown, the values of the selected component SHALL follow the page within a second, also without an observer: bindables, properties, attributes, one-line previews, the rows of open objects and lists, and Computed values that Aurelia reads itself. Open rows SHALL stay open. A field being edited SHALL be left alone. A getter shown as "(…)" SHALL NOT run. No read SHALL run while the inspector is hidden or the last one is open. Aurelia 1 and 2, on every surface.

#### Scenario: Field without an observer [unit]
- **WHEN** the page changes a plain field from 3 to 1 and a second passes
- **THEN** its row reads 1 without a click

#### Scenario: Open object [unit]
- **WHEN** `order` is open and the page changes `order.status`
- **THEN** the preview and the child row show the new value, and `order` is still open

#### Scenario: Editing [unit]
- **WHEN** a row has an open editor field and the page changes its value
- **THEN** the text in the field stays

#### Scenario: Getter not read [unit]
- **WHEN** a Computed row shows "(…)" and ten seconds pass
- **THEN** its getter did not run

#### Scenario: Hidden inspector [unit]
- **WHEN** another tab is shown
- **THEN** the page is not asked

#### Scenario: Computed beside its source [e2e]
- **WHEN** the page sets `value` to 1 on either fixture
- **THEN** `doubled` reads 2 within 2 s

### Requirement: Refresh reads the selected component
Refresh in Components SHALL read the values of the selected component at once, as well as the tree.

#### Scenario: Refresh [unit]
- **WHEN** the user presses Refresh with `counter` selected
- **THEN** the tree and the values of `counter` are read
