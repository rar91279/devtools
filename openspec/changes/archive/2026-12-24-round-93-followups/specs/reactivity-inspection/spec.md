## ADDED Requirements

### Requirement: Getters read only by getters
On Aurelia 1 a getter that is named in the `@computedFrom` of a listed getter SHALL be listed too, with its own reads, through every level. A cycle SHALL end the walk. Aurelia 2 lists them already.

#### Scenario: Three getters in a row [unit]
- **WHEN** the view reads `label`, `label` reads `total` and `total` reads `items` on Aurelia 1
- **THEN** `label`, `total` and `items` each have a row, and the chain of `items` reaches `label`
