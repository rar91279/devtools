## ADDED Requirements

### Requirement: Value rows open by key
On a focused value row ArrowRight SHALL open an expandable value, or go to its first child when it is open; ArrowLeft SHALL close it, or go to its parent row. Enter SHALL edit an editable value and open or close an expandable one that cannot be edited. In an editor field the keys SHALL keep their meaning.

#### Scenario: Open and close [unit]
- **WHEN** the row `order` has focus and the user presses ArrowRight, then ArrowLeft
- **THEN** the object is open, then closed

#### Scenario: Enter on a read-only object [unit]
- **WHEN** a row with an object that cannot be edited has focus and the user presses Enter
- **THEN** the object is open
