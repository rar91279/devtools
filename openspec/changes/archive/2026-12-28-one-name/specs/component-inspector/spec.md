## MODIFIED Requirements

### Requirement: Component names are plain links
A component name that selects the component from inside a sentence or list ("Declared in", "Waiting for", Resources "Used by components") SHALL use the plain link style without an icon; icon text buttons SHALL be used only for actions.

#### Scenario: Waiting for [unit]
- **WHEN** the inspector shows "Waiting for user-card"
- **THEN** `user-card` is a `link-btn` without `data-icon`

#### Scenario: Used in [e2e]
- **WHEN** Resources shows `user-card` used in `app` on the v2 fixture
- **THEN** `app` is a plain link and selecting it shows `app` in Components
