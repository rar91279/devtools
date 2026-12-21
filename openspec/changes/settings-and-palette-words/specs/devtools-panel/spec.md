## ADDED Requirements

### Requirement: Palette action words
The command palette SHALL label the Settings action "Open Settings" and the shortcuts action "Show keyboard shortcuts".

#### Scenario: Labels [unit]
- **WHEN** the palette opens
- **THEN** it lists "Open Settings" and "Show keyboard shortcuts"

### Requirement: Duplicate component rows say where
A palette component row whose name appears more than once SHALL show in its detail the parent row's name and its place among the rows of that name, "in <parent> · <i> of <n>", after the frame name when it has one. A name that appears once SHALL keep its detail as before.

#### Scenario: Two user-cards [unit]
- **WHEN** the tree has two `user-card` rows under `repeat`
- **THEN** their palette rows show "in repeat · 1 of 2" and "in repeat · 2 of 2"
