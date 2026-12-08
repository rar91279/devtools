## ADDED Requirements

### Requirement: Rows re-measured when their size changes
A virtual list (the component tree and the Timeline) SHALL re-measure its row height when a rendered row changes size, such as after a font size or zoom change, and SHALL recompute its window and spacer with the new height.

#### Scenario: Font size change [unit]
- **WHEN** a rendered row's height changes from 20 px to 24 px
- **THEN** the spacer height becomes the visible row count times 24
