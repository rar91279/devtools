## ADDED Requirements

### Requirement: Waits for the state read after a page change
A real-DevTools spec that changes the page (a reload, a typed URL, a move to another app) SHALL wait for the panel state it reads next, such as the field, the row or the selection, and SHALL NOT rely on a fixed wait or a longer timeout alone.

#### Scenario: Another app in the same tab [e2e]
- **WHEN** a spec moves the inspected tab from the Aurelia 2 fixture to the Aurelia 1 fixture with the Router tab open, with `SLOW=4`
- **THEN** the Navigate field is present and empty within the spec's wait, in 3 of 3 runs
