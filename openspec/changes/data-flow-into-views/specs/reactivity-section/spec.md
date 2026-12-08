## ADDED Requirements

### Requirement: Goes to into views
Goes to SHALL show a template-controller hop as plain text ("repeat · user of users") and the hops inside its views one 12px indent step under it, one more step per nested controller, with the grouping note ("in each of 4 items") after the mode, and "and <n> more" for views past the cap. The collapsed summary SHALL count only the leaf hops in "Goes to: <n>".

#### Scenario: Fixture users [e2e]
- **WHEN** app is selected on the v2 or v1 fixture and its `users` row is opened
- **THEN** Goes to shows `user-card · name` with "in each of 2 items" (the fixture renders 2 users) one step in under the repeat hop

#### Scenario: Budget [e2e]
- **WHEN** every fixture component's data flow is read with `stressItems` on
- **THEN** each read takes less than 50 ms
