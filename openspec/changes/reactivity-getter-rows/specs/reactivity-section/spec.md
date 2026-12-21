## ADDED Requirements

### Requirement: Getter rows
A getter chain's row SHALL read "getter" where other rows read "property". Its "Comes from" SHALL list one "reads <name>" hop per read property, each a button that expands and focuses that property's row in the same section and announces "Showing <name>". A getter that reads nothing SHALL show no Comes from group. Aurelia 1 and Aurelia 2.

#### Scenario: Walk from a property to its getter and back [e2e]
- **WHEN** `counter` is selected on each fixture, Reactivity is expanded, and the user activates "get doubled" under the `value` row, then "reads value" under the `doubled` row
- **THEN** the `doubled` row reads "getter" and is expanded and focused, then the `value` row is expanded and focused

### Requirement: Reacts here goes to the getter row
In "Reacts here", "get <name>" SHALL go to the getter's row when the section has one, with the title "Show the <name> row", and SHALL open the getter in Sources otherwise.

#### Scenario: Getter without a row [unit]
- **WHEN** Reacts here lists "get report" and the section has no `report` row
- **THEN** activating it opens `report` in Sources as before
