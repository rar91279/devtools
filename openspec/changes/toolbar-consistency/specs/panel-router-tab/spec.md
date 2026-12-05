## ADDED Requirements

### Requirement: Refresh routes
The Router's view row SHALL end with the shared Refresh button ("Refresh routes", "Reload routes from the page") in both views, after Clear history (History only) and a spacer. It SHALL reload the route tree and the current route and announce "Routes reloaded"; History SHALL not be cleared or reloaded.

#### Scenario: Refresh [unit]
- **WHEN** the user activates "Refresh routes"
- **THEN** the route snapshot is pulled once, "Routes reloaded" is announced and History keeps its items
