## ADDED Requirements

### Requirement: Unsupported router notice
When the page's router is not `@aurelia/router` (for example `@aurelia/router-direct`), the Router tab SHALL show the title "This router is not supported" and the text "The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual.".

#### Scenario: router-direct [unit]
- **WHEN** the router snapshot has status `unsupported`
- **THEN** the notice title is "This router is not supported" and the text names @aurelia/router
