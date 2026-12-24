## MODIFIED Requirements

### Requirement: Aurelia's own messages checkbox
The Messaging tab SHALL show one chip "Framework" (`layer-chip`, `aria-pressed`, title "Show Aurelia's own messages (router, i18n)"), the word Services and Resources use, in the search row of both views, with one shared state, not pressed by default and remembered, that shows or hides `au:` and `i18n:` messages and the framework channels group.

#### Scenario: Default hides framework messages [unit]
- **WHEN** the Subscribers view opens with default settings
- **THEN** no `au:router:*` row is in the tree, and pressing the chip brings the group back

#### Scenario: Rendered once [unit]
- **WHEN** one view of the Messaging tab is shown
- **THEN** exactly one visible element is named "Framework" and no checkbox has that name
