## ADDED Requirements

### Requirement: Room in the hook is won without loss
A change that shrinks the hook SHALL keep the names, arguments and results of every hook call, so a published panel works with it, and SHALL remove no function, also none for agents. The byte bars SHALL NOT be raised.

#### Scenario: Same calls [unit]
- **WHEN** the installed hook is compared with the list of its calls
- **THEN** every call is there

#### Scenario: Bars [unit]
- **WHEN** the four files are built
- **THEN** each is within its bar
