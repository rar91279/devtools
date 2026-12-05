## MODIFIED Requirements

### Requirement: Show a component's route from another tab
The Router tab SHALL expose `showComponentRoute(componentId)`: it SHALL switch to the Routes view, clear a search that hides the target, select the route node whose `componentId` matches, scroll it into view and focus it. When no node matches it SHALL select the current route and announce "This component has no route of its own. Showing the current route.".

#### Scenario: Matching node [unit]
- **WHEN** `showComponentRoute('aui-7')` runs and a route node has `componentId` `aui-7`
- **THEN** that node is selected and focused in the Routes view

#### Scenario: No matching node [unit]
- **WHEN** `showComponentRoute('aui-99')` runs and no node has that component
- **THEN** the current route is selected and the fallback sentence is announced
