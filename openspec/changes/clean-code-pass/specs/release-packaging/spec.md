## ADDED Requirements

### Requirement: No dead view-model members
A unit test SHALL fail when a class member of a view-model under `src/panel`, `src/sidebar` or `src/sources` is named only at its definition in `src/` (`.ts` and `.html`) and nowhere in `e2e/`, except Aurelia lifecycle callbacks, constructors and `*Changed` callbacks. Unit tests alone SHALL NOT count as a reader.

#### Scenario: Clean tree [unit]
- **WHEN** the guard runs on the round 80 tree after the clean-code pass
- **THEN** it finds no member

#### Scenario: Dead getter [unit]
- **WHEN** a view-model gets a getter that no template, no other source file and no e2e spec names
- **THEN** the guard fails and names the file and the getter
