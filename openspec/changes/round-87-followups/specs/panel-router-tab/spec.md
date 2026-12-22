## MODIFIED Requirements

### Requirement: Refresh routes
On the Routes view the status bar SHALL hold the shared Refresh button ("Refresh routes", "Read routes again from the page"); on History it SHALL hold none, and History ends its row with Clear history. Refresh routes SHALL reload the route tree and the current route and announce "Routes reloaded" once that read's answer is shown; a read that a newer read overtook, or that did not run because the tab is hidden, SHALL announce nothing. History SHALL not be cleared or reloaded.

#### Scenario: Refresh [unit]
- **WHEN** the user activates "Refresh routes"
- **THEN** the route snapshot is pulled once, "Routes reloaded" is announced and History keeps its items

#### Scenario: Overtaken refresh [unit]
- **GIVEN** a Refresh routes read is still waiting for the page
- **WHEN** the user activates "Refresh routes" again and the second read answers first
- **THEN** "Routes reloaded" is announced once, for the second read, and the first read's late answer announces nothing
