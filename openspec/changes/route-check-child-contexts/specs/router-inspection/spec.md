## MODIFIED Requirements

### Requirement: Child routes in the route test
`testRoute` SHALL return `child` with the open child's answer for the rest of the path, level by level, from recognizers only (Aurelia 1: the active child router; Aurelia 2: the open route node's child config context), and `rest` when no child could check it. It SHALL NOT navigate, load, or create a router or context.

#### Scenario: Nested match [unit]
- **WHEN** `testRoute('reports/q1')` runs with `reports` active and a viewport child router whose recognizer matches `:quarter`
- **THEN** it returns `{ route: 'reports', params: {}, query: {}, child: { route: ':quarter', params: { quarter: 'q1' }, query: {} } }` and no `navigate` is called

#### Scenario: Aurelia 2 nested match [unit]
- **WHEN** `testRoute('reports/q2')` runs on an Aurelia 2 router whose open node `reports` has a child config context recognising `:quarter`
- **THEN** it returns `child { route: ':quarter', params: { quarter: 'q2' } }` and no `load` is called

#### Scenario: Rest [unit]
- **WHEN** `reports` is not active, or is active without child routes, on either version
- **THEN** the result has `rest: 'q1'` and no `child`

#### Scenario: Child redirect and error [unit]
- **WHEN** the Aurelia 2 child context recognises a redirect, or its `recognize` throws
- **THEN** the child level has `redirectTo`, or the error, and the call does not throw
