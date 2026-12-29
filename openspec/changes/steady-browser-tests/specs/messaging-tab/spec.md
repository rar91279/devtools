## MODIFIED Requirements

### Requirement: Snapshot freshness
The tab SHALL read a snapshot on first show, on Refresh, after an inspected-page navigation, and, while the tab is visible, after a router `navigation-end` or the `page-load` of a started app (coalesced to one read per 250 ms); it SHALL NOT poll or read while hidden. The selection SHALL be kept by name across snapshots and the selected name's listeners reloaded.

#### Scenario: Navigation-end refresh (unit, fake timers)
- **GIVEN** the tab is visible
- **WHEN** three `navigation-end` events arrive within 100 ms
- **THEN** one snapshot read happens 250 ms after the first

#### Scenario: Hidden tab does not read (unit)
- **WHEN** a `navigation-end` event arrives while the tab is hidden
- **THEN** no snapshot read happens

#### Scenario: Selected name gone (unit)
- **WHEN** the selected `refresh` is missing from the next snapshot
- **THEN** the detail shows "refresh is no longer subscribed."

#### Scenario: Answer before the app has started (unit, fake timers)
- **WHEN** the first answer after a page navigation lists the app without its subscriptions, and `page-load` arrives then
- **THEN** one more snapshot read shows them
