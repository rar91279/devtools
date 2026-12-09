## ADDED Requirements

### Requirement: Show hidden (cached) components setting
The panel's Settings "Components tree" group SHALL have a checkbox "Show hidden (cached) components", off by default, stored as a boolean under `au-devtools.tree.cached` and kept across sessions; the Elements pane SHALL have no such setting.

#### Scenario: Default and stored [unit]
- **WHEN** the panel opens Settings with no stored value and the user checks the box
- **THEN** the box was unchecked and `au-devtools.tree.cached` holds `true`

### Requirement: Cached rows
While the setting is on, the Components tree SHALL show each cached component as a muted row (class `inactive`) with the badge word "cached" and an accessible name ending ", cached", under the template controller that keeps it, with no hover overlay and no Reveal in Elements.

#### Scenario: Muted row [unit]
- **WHEN** the tree renders a node with `inactive: true`
- **THEN** the row has class `inactive`, the "cached" badge and an `aria-label` ending ", cached"

#### Scenario: Aurelia 1 toggled panel [e2e]
- **WHEN** the setting is on and the user clicks Toggle Panel on the Aurelia 1 fixture
- **THEN** `toggled-panel` stays as a muted cached row under its `if`, selecting it shows the read-only inspector with the "Hidden by if" note, and it turns into a normal row when toggled back

#### Scenario: Aurelia 2 toggled panel and no cache [e2e]
- **WHEN** the setting is on and the user hides `toggled-panel` on the Aurelia 2 fixture
- **THEN** it stays as a muted cached row, and `home-page`'s `leaky-panel` (`cache: false`) never shows as cached

### Requirement: is:cached qualifier
The Components search SHALL read `is:cached` as a qualifier matching only cached rows, combined with the other qualifiers and the text by AND.

#### Scenario: Only cached rows [unit]
- **WHEN** the search text is `is:cached` and the tree has one cached row
- **THEN** only that row and its ancestors are shown
