## ADDED Requirements

### Requirement: Reload note is announced
When the Components tab shows the "<name> is not on the reloaded page. …" note, it SHALL announce the same text once through the shared live region, and the visible note SHALL NOT be a live region of its own.

#### Scenario: Note announced [unit]
- **WHEN** the note "counter is not on the reloaded page. Selected its parent app." is shown
- **THEN** the announcer received that text once and the rendered note has no `role` attribute
