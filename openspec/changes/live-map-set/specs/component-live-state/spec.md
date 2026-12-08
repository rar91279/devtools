## ADDED Requirements

### Requirement: Expanded Map and Set rows follow the page
While the inspector is visible and at least one Map or Set row of a component property (or one of its groups) is expanded, the panel SHALL ask the hook once a second which of those collections changed, and SHALL show a changed collection's new size and rows with the changed mark. No ask SHALL run with no such row expanded or with the inspector hidden.

#### Scenario: No row expanded [unit]
- **WHEN** no Map or Set row is expanded, or the inspector is hidden
- **THEN** the panel makes no ask

#### Scenario: Role added in the page [e2e]
- **WHEN** `teams[0].roleCounts` is expanded on the v2 fixture and the page adds a role, and the same with the Aurelia 1 fixture's Map and Set
- **THEN** the new entry shows within 2 s with the changed mark

### Requirement: Map and Set compare in the hook
The hook SHALL compare each asked collection's size and the one-line previews of its shown range (at most 100 entries) with the previous ask, SHALL answer only changed collections, SHALL keep no app values between asks, and SHALL forget a collection left out of an ask.

#### Scenario: Entry added [unit]
- **WHEN** an expanded Map gains an entry between two asks
- **THEN** the next ask reports it once with the new size and rows, and the ask after that reports nothing

#### Scenario: Value changed under a key [unit]
- **WHEN** the value under an existing key changes its preview
- **THEN** the next ask reports that Map

#### Scenario: Unchanged and closed [unit]
- **WHEN** a Map has not changed, or its row was closed before the ask
- **THEN** it is not reported, and a closed row's compare state is dropped

#### Scenario: Large Map group [unit]
- **WHEN** the first group of a 10 000-entry Map is expanded
- **THEN** one ask compares 100 previews and takes under 2 ms (median of 7)
