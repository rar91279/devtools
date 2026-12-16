## ADDED Requirements

### Requirement: Framework area from mapped files
The area of a "Framework (<area>)" cell SHALL come from the innermost framework frame of the stack whose file, as served or as mapped through the page's source map, names a known area; Vite dev server deps chunks (`/node_modules/.vite/deps/…`, with or without a `?v=` query) SHALL be mapped like any other file. Only when no frame names an area SHALL the cell read "Framework".

#### Scenario: Dev server deps stack names its area [unit]
- **WHEN** a view stack's frames are all in `/node_modules/.vite/deps/chunk-*.js` as served on the Vite dev server, the source map maps them to `@aurelia/*` files, and hiding is on
- **THEN** the graph has one cell "Framework (<area>)" named after the innermost of those frames with a known area, not "Framework"

#### Scenario: Dev server deps frames mapped [e2e]
- **WHEN** on the v2 fixture served by the Vite dev server, the v2 production build and the v1 fixture the user records creations while showing the profile card and adding users, and stops, with hiding on
- **THEN** every framework-only stack whose frames name an area is drawn as a "Framework (<area>)" cell, so no cell reads plain "Framework"

#### Scenario: Dev server in Chrome [manual]
- **WHEN** on the v2 fixture's Vite dev server the user records creations while showing the profile card and stops, with hiding on
- **THEN** no framework-only cell reads plain "Framework"
