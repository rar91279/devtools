## ADDED Requirements

### Requirement: Counting without the outline
`enableUpdateHighlight(on, outline)` SHALL count updates and keep recent updates whenever `on` is true; it SHALL draw boxes only when `outline` is not `false`. With outline off the hook SHALL create no flash host, read no component rect and keep no box; switching outline off SHALL remove the host. Aurelia 1 and Aurelia 2.

#### Scenario: Outline off counts [unit]
- **WHEN** tracking is on with outline off and a component updates 3 times
- **THEN** its count is 3, `getRecentUpdates` lists the updates, `getUpdateFlashes()` is empty and the rect function was never called

#### Scenario: Outline off in the page [e2e]
- **WHEN** on the v2 and the v1 fixture Track updates is on, Outline updates is off and the user clicks the counter
- **THEN** the tree count of the counter rises and there is no `au-devtools-updates` element in the document
