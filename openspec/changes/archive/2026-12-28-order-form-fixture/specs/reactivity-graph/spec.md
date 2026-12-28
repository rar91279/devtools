## ADDED Requirements

### Requirement: A real large graph to test with
Both test apps SHALL have a component `order-form` with 40 properties and getters that depend on each other, on a page of its own, whose graph has more than 20 and fewer than 300 boxes.

#### Scenario: Page of the form [e2e]
- **WHEN** the page of `order-form` is opened on the v2 and the v1 fixture and its graph is shown
- **THEN** the graph draws more than 60 boxes
