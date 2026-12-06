## MODIFIED Requirements

### Requirement: Memory counts contract
The hook SHALL expose `getMemoryCounts(listeners?)` returning `MemoryCounts` with `takenAt`, `components`, `componentNames` (custom elements on the page counted by name), `views`, `bindings`, `messageSubscribers`, `signalSubscribers`, `domNodes`, `listeners` and `pageMemory`, and `{ error }` instead of throwing, on Aurelia 1 and Aurelia 2 pages. Fields it cannot count on the page SHALL be `null`.

#### Scenario: Aurelia 1 [unit]
- **WHEN** `getMemoryCounts()` runs on a page with only an Aurelia 1 app
- **THEN** `components`, `views`, `bindings`, `messageSubscribers`, `signalSubscribers` and `domNodes` are numbers

#### Scenario: Names [unit]
- **WHEN** the page shows an app with two `user-card` elements
- **THEN** `componentNames['user-card']` is 2
