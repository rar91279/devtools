## ADDED Requirements

### Requirement: Load without a router
When the page has no router, Load SHALL show "This page has no router." and SHALL NOT say the navigation was cancelled. Aurelia 1 and Aurelia 2.

#### Scenario: No router [unit]
- **WHEN** `routerLoad` returns `{ error: 'no-router' }` for `/users`
- **THEN** the Router tab shows "This page has no router."

#### Scenario: Hook answer [unit]
- **WHEN** `routerLoad` runs with app records that have no router, for an Aurelia 2 and an Aurelia 1 record
- **THEN** it returns `{ error: 'no-router' }`
