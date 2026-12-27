## MODIFIED Requirements

### Requirement: Selection, reload and detach while open
When another component is selected the graph SHALL show that component. During a page reload it SHALL dim the last graph and then show the restored selection. When the component is gone it SHALL keep the last graph, say "This component is no longer on the page." and stop refreshing. With no component selected it SHALL dim the last graph, say so, and offer neither "Show row" nor "Select in Components".

#### Scenario: Detached [unit]
- **WHEN** the shown component is removed
- **THEN** the view says "This component is no longer on the page." and the boxes stay

#### Scenario: Reload [e2e]
- **WHEN** the page reloads while the graph is open
- **THEN** the graph shows the same component again or says that no component is selected, without an error
