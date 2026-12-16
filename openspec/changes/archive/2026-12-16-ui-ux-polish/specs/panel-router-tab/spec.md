## ADDED Requirements

### Requirement: Another app's router state is forgotten
When the inspected tab loads a page of another origin, the Router tab SHALL clear the picked route, the Navigate text, the last navigate result and the history, and read the new page's routes. A reload of a page of the same origin SHALL keep them.

#### Scenario: Origin change [unit]
- **WHEN** a route is picked, Navigate holds `/users/2`, two history rows exist and the page navigates first within the same origin and then to another origin (the first origin read failing once)
- **THEN** everything stays after the same-origin navigation, and after the other origin the deepest active route is selected, Navigate is empty, the history is empty and there is no result

#### Scenario: v2 to v1 in one tab [e2e]
- **WHEN** Navigate holds `/users/2` on the v2 fixture and the tab goes to the v1 fixture
- **THEN** the Navigate field is shown empty
