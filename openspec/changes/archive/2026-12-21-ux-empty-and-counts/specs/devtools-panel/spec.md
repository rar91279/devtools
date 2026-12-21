## ADDED Requirements

### Requirement: Empty sections close with none
A collapsible detail section with nothing to show SHALL render only its closed header with "none" (or "off" for a switched-off recorder) in the count slot and no body, as the inspector's Dependency injection section does; a reason, when one is needed, SHALL be in the header's title. A section with items SHALL show their count in the slot. The inspector's Updates section keeps its body, which offers Turn on or says how updates arrive. This applies on Aurelia 1 and 2.

#### Scenario: Service nobody injects [unit]
- **WHEN** a registration no component injects is selected in Services
- **THEN** the Used by header shows "none", has no body and its title says "No component injects it. Service-to-service injection is not tracked."

#### Scenario: Idle page [unit]
- **WHEN** the Overview has no error and nothing records
- **THEN** no "This page" section and no "No router, no store" text is rendered

#### Scenario: Payload with only its type [unit]
- **WHEN** a Store action whose payload is `{ type: 'increment' }` and whose row label is "increment" is selected
- **THEN** no Action payload section is shown

### Requirement: Row counts in words
Panel rows SHALL write counts as words ("2 updates", "user-card (3 instances)", "2 times") and SHALL NOT use "×N", "N×" or "(N)"; a count of one instance SHALL show the name only. Group headings MAY keep "(N)". Outline labels drawn on the page and sizes ("240 × 96") are not rows. A section's count SHALL equal the rows it shows.

#### Scenario: Memory summary [unit]
- **WHEN** the first Memory snapshot has three `user-card` and one `app`
- **THEN** the summary reads "user-card (3 instances)" and "app" without a count, and contains no "×"

#### Scenario: Repeat context count [unit]
- **WHEN** a repeated item's context has eight entries of which three are shown as rows
- **THEN** the Repeat context count reads 3

### Requirement: Empty list parts are hidden
A list part with no rows, such as the inspector's "Goes to" and the Overview "This page", SHALL be hidden, and the Overview SHALL NOT say "No router, no store".

#### Scenario: Nothing goes on [unit]
- **WHEN** the selected property's reactivity chain has no outgoing hop
- **THEN** no "Goes to" term is rendered
