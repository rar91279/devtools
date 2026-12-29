## MODIFIED Requirements

### Requirement: Aurelia 1 router layouts
The page that an Aurelia 1 route with a layout shows SHALL be a child of the layout component, with everything below it, and SHALL be listed once. A page that a cached layout still holds from before SHALL NOT be listed. Memory, Resources and the leak check SHALL walk it too. A page whose first node the layout moved SHALL stay inspectable and editable while it is attached.

#### Scenario: Layout walk [unit]
- **WHEN** `buildV1Tree` gets a `router-view` whose slot holds a layout with the view of `home-page` among its children
- **THEN** the snapshot has `router-view` › `shell-layout` › `home-page` with the components of the page

#### Scenario: Layout route [e2e]
- **WHEN** the Aurelia 1 fixture opens `/framed?layout`
- **THEN** the tree lists `framed-page` under `shell-layout`, and the counts of Memory equal those of the tree

#### Scenario: Cached layout [unit]
- **WHEN** a layout with `view-cache` holds the unbound page `home-page` and the bound page `user-page`
- **THEN** the tree has only `user-page` below the layout, and an element of the page belongs to `user-page`

#### Scenario: Cached layout in the fixture [e2e]
- **WHEN** the Aurelia 1 fixture goes from one route with the cached layout to another and back
- **THEN** the tree has one page each time
