## ADDED Requirements

### Requirement: Router hooks in the Lifecycle hooks list
The Lifecycle hooks list SHALL also list the router hooks the view-model implements, after the lifecycle hooks, each marked "(router)" with Open in Sources and Open in editor: `canLoad`, `loading`, `loaded`, `canUnload`, `unloading` on Aurelia 2 and `canActivate`, `activate`, `canDeactivate`, `deactivate` on Aurelia 1. Router hooks that are not implemented SHALL NOT be listed, and the header count SHALL cover both kinds.

#### Scenario: Aurelia 2 [unit]
- **WHEN** a v2 view-model implements `attached` and `loading`
- **THEN** the snapshot lists `attached` and then `loading` with `router: true`, and no other router hook

#### Scenario: Aurelia 1 source [unit]
- **WHEN** Open in Sources is asked for `activate` of a v1 routed component
- **THEN** `lifecycleHookSource` returns the view-model's `activate` function

#### Scenario: Fixtures [e2e]
- **WHEN** the user selects `user-detail` on the Aurelia 2 and on the Aurelia 1 fixture
- **THEN** its router hook row shows "(router)" and Open in Sources opens the hook
