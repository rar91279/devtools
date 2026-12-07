## ADDED Requirements

### Requirement: Aurelia 1 container lookup
On Aurelia 1, `findContainerId(componentId)` SHALL walk from the component's host element up through `parentElement` and answer the first container the tree lists (`own: true` when it is the component's own), else `root:<app index>` with `own: false`. It SHALL return `{ error }` instead of throwing.

#### Scenario: Own container [unit]
- **WHEN** `findContainerId` is called for a v1 `service-scope` whose container holds an app registration
- **THEN** it answers `service-scope`'s instance id with `own: true`

#### Scenario: Nearest listed [unit]
- **WHEN** `findContainerId` is called for a v1 `counter` with no app registrations and no listed ancestor
- **THEN** it answers `root:0` with `own: false`
