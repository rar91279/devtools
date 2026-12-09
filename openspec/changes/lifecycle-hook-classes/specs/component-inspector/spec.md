## MODIFIED Requirements

### Requirement: Implemented lifecycle hooks only
The Lifecycle hooks section SHALL list only the hooks the component implements or that a `@lifecycleHooks` class runs for it, with their count in the header, and SHALL say "This component implements no lifecycle hooks." when there are none.

#### Scenario: No hooks [unit]
- **WHEN** the snapshot has no implemented hook and no hook class
- **THEN** the header reads "Lifecycle hooks 0" and the body says "This component implements no lifecycle hooks."

#### Scenario: Class-only hook [unit]
- **WHEN** the component has no `loading` method and a `@lifecycleHooks` class runs `loading` for it
- **THEN** `loading` is listed and the header count includes it

## ADDED Requirements

### Requirement: Lifecycle hook classes
On Aurelia 2, each hook row SHALL list, one 12px step in, the `@lifecycleHooks` classes that run that hook for the component ("also runs AuditHooks.loading()", or "runs AuditHooks.loading()" when the component does not implement it), read from the controller's `lifecycleHooks` without resolving or creating anything. Each row SHALL keep its Open in Sources and Open in editor in `open-actions` at the right end. Aurelia 1 SHALL list none.

#### Scenario: Snapshot classes [unit]
- **WHEN** a controller's `lifecycleHooks.loading` holds one `AuditHooks` entry
- **THEN** the `loading` hook has `classes [{ name: 'AuditHooks', index: 0 }]`

#### Scenario: No lifecycleHooks [unit]
- **WHEN** the controller has no `lifecycleHooks` (Aurelia 1, or none registered)
- **THEN** no hook has `classes`

#### Scenario: Sub-row [unit]
- **WHEN** the inspector renders a hook with one class
- **THEN** a sub-row one 12px step in reads "also runs AuditHooks.loading()" with Open in Sources and Open in editor at its right end

#### Scenario: Class-only hook row [unit]
- **WHEN** the component does not implement `loading` and `AuditHooks` runs it
- **THEN** the `loading` row has no buttons of its own and its sub-row reads "runs AuditHooks.loading()"

### Requirement: Router hook classes only on routed components
A router hook class (`canLoad`, `loading`, `loaded`, `canUnload`, `unloading`) SHALL be listed only on a component a route renders, that is one whose container's parent owns a route context other than the root one, because the router calls those hooks on no other component.

#### Scenario: Router hook class off a routed component [unit]
- **WHEN** `lifecycleHooks.loading` holds `AuditHooks` for a component no route renders, or for the app under the root route context
- **THEN** no `loading` row is listed, while a non-router hook class such as `binding` still is

#### Scenario: Fixture hook class [e2e]
- **WHEN** the user selects `user-detail` on the v2 fixture
- **THEN** Lifecycle hooks lists `loading` with the sub-row "also runs AuditHooks.loading()" one 12px step in, and `nav-bar` lists no hook class
