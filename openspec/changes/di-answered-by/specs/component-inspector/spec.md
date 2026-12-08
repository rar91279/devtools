## ADDED Requirements

### Requirement: Answered-by line on injected rows
Each Injected row SHALL show under the name where the dependency comes from ("from <owner> · <lifetime>", the owner as a select link), "also registered in <owner> (not used)" when a farther container registers it too, or the not-registered or resolver text, in the panel and the Elements pane.

#### Scenario: Line rendered [unit]
- **WHEN** the inspector renders a dependency answered by `service-scope` as `singleton` and shadowing Root
- **THEN** the row reads "from service-scope · singleton" with `service-scope` as a link and "also registered in Root (not used)"

#### Scenario: Aurelia 1 aggregator in real DevTools [e2e]
- **WHEN** the user selects `service-scope` on the Aurelia 1 fixture and opens Dependency injection
- **THEN** its `EventAggregator` row reads "from service-scope" and "also registered in Root (not used)"
