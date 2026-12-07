## ADDED Requirements

### Requirement: Aurelia 1 template controller rows and shadow badge
On Aurelia 1 the Components tree SHALL show template-controller rows and the "shadow DOM" badge as on Aurelia 2, with the same Hide settings and defaults.

#### Scenario: v1 fixture rows [e2e]
- **WHEN** the v1 fixture is open in real DevTools
- **THEN** the tree shows `repeat` with two `user-card` rows under it and `if` with `toggled-panel` under it, and `shadow-child` carries the "shadow DOM" badge while `shadow-card` does not

#### Scenario: Components only on v1 [e2e]
- **WHEN** the user turns on "Components only" on the v1 fixture
- **THEN** the `repeat` and `if` rows are gone and the `user-card` rows are shown under `app`
