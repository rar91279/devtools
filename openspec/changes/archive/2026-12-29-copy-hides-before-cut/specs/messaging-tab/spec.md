## ADDED Requirements

### Requirement: Message JSON hides before the cut
*Copy as JSON* of a message SHALL hide every value under a key that Hide values matches, also objects, lists and numbers, when the payload is larger than the 1 MB the page gives. Aurelia 1 and Aurelia 2.

#### Scenario: Object under a hidden key [unit]
- **WHEN** a payload of more than 1 MB holds `session: { id: 7 }` and is copied
- **THEN** the text has `"session": "[hidden]"` and no `id`

#### Scenario: Hiding off [unit]
- **WHEN** the pattern is empty
- **THEN** the text holds every value

#### Scenario: Hook of rc.4 [unit]
- **WHEN** the hook gives JSON without hiding
- **THEN** the panel hides it as before
