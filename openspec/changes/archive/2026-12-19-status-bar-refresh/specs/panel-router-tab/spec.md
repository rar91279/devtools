## MODIFIED Requirements

### Requirement: Refresh routes
On the Routes view the status bar SHALL hold the shared Refresh button ("Refresh routes", "Read routes again from the page"); on History it SHALL hold none, and History ends its row with Clear history. Refresh routes SHALL reload the route tree and the current route and announce "Routes reloaded"; History SHALL not be cleared or reloaded.

#### Scenario: Refresh [unit]
- **WHEN** the user activates "Refresh routes"
- **THEN** the route snapshot is pulled once, "Routes reloaded" is announced and History keeps its items

### Requirement: Router counts in the status bar
The status bar SHALL show "N routes" on the Routes sub tab and "N navigations" on the History sub tab, and the route search match item ("N matches", then "k of N" after a step) while Find route has text. The status bar's Refresh SHALL show only on the Routes sub tab.

#### Scenario: Routes [unit]
- **WHEN** the Routes sub tab shows a tree of 6 routes
- **THEN** the status bar reads "6 routes" and holds "Refresh routes"; on History it holds no Refresh
