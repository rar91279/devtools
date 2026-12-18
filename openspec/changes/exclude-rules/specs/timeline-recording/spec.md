## ADDED Requirements

### Requirement: Exclude rules contract
The hook SHALL expose `setExcludeRules(rules)`, taking a list of `ExcludeRule` (`{ on: 'event', layer, title }`, `{ on: 'component', name }`, `{ on: 'message', name }`), ignoring malformed entries and keeping at most 50. Matching SHALL be exact and case-sensitive. With no rules the check SHALL cost one size test per row.

#### Scenario: Malformed rules [unit]
- **WHEN** `setExcludeRules([{ on: 'event', layer: 'events' }, { on: 'component', name: 'clock' }, 'x'])` is called
- **THEN** only the `clock` component rule applies

### Requirement: Exclude rules before the buffer
A Timeline row whose layer and title match an event rule, or whose component name matches a component rule, SHALL NOT be stored, emitted, counted against the buffer or used as a cause, on Aurelia 1 and Aurelia 2. Rows recorded before the rule SHALL stay.

#### Scenario: Excluded event [unit]
- **WHEN** the rules hold `{ on: 'event', layer: 'events', title: 'input' }` and the page fires `input` and `click` events while recording
- **THEN** `getTimeline()` holds the `click` row and no `input` row, and the dropped count is unchanged

#### Scenario: Excluded component [unit]
- **WHEN** the rules hold `{ on: 'component', name: 'clock' }` and `clock` and `counter` both record rows
- **THEN** only the `counter` rows are stored

#### Scenario: Excluded row is no cause [unit]
- **WHEN** an excluded `click` row is followed in the same task by a publish
- **THEN** the publish row has no `cause` pointing at the excluded row

#### Scenario: Rules after a reload [e2e]
- **WHEN** an event rule exists, the page reloads and the Timeline records on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** no row of the excluded event appears
