## ADDED Requirements

### Requirement: An unsteady test is explained, not repeated
A browser test that failed and passed again without a change SHALL be made steady only by waiting for the state its next step needs, or by a fix in the product with a unit test. It SHALL NOT get a longer time limit, a retry or a fixed wait. When no cause is proven, the test SHALL stay as it is and `docs/team/backlog.md` SHALL say what was ruled out.

#### Scenario: Click while picking starts [e2e]
- **WHEN** a spec presses Pick and clicks a component in the page
- **THEN** it first waits until the outline of the page names that component

#### Scenario: Six known tests [e2e]
- **WHEN** QA repeats each of the six tests of round 102 ten times
- **THEN** each passes every time, or its row in the backlog is open with the new log
