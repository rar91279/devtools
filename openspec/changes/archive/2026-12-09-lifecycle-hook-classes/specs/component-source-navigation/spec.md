## ADDED Requirements

### Requirement: Open a lifecycle hook class method
Open in Sources and Open in editor on a lifecycle hook class sub-row SHALL open that class's hook method, found through the class entry's instance, by the same lookup and messages as a component's own hook.

#### Scenario: Class source [unit]
- **WHEN** `lifecycleHookSource(controller, 'loading', 0)` runs for a controller whose first `loading` entry is `AuditHooks`
- **THEN** it returns `AuditHooks`' `loading` method

#### Scenario: Open in Sources [e2e]
- **WHEN** the user presses Open in Sources on the `AuditHooks.loading()` sub-row of `user-detail` on the v2 fixture
- **THEN** Sources opens `audit-hooks.ts`
