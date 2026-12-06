## ADDED Requirements

### Requirement: Hook source through profiler wrappers
`getLifecycleHookSource(componentKey, hook)` SHALL return the user's original function when a profiler wrapper is installed on that hook, and SHALL accept the router hook names `canLoad`, `loading`, `loaded`, `canUnload` and `unloading` for Aurelia 2 components.

#### Scenario: While recording [unit]
- **WHEN** profiling has wrapped `Base.prototype.binding` and the source of `binding` is asked for a `Child`
- **THEN** the original `Base.prototype.binding` is returned

#### Scenario: Router hook in Sources [e2e]
- **WHEN** the user opens `loading` of `user-detail` in Sources from the inspector while the Profiler records
- **THEN** Sources shows `user-detail.ts`
