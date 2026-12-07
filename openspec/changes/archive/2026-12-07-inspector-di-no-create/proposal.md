## Why

On Aurelia 2 the inspector's Dependency injection section calls `container.get(key)` for every key a component injects. Each read (every selection and refresh) then constructs a new transient, runs a callback registration and creates `newInstanceOf`, `newInstanceForScope`, `factory` and `all` instances: the inspector runs the user's constructors (requests, subscriptions, counters) and shows an instance the component does not hold. A correctness bug in the user's app; the inspector must never change the app it inspects.

Roadmap feature id: `inspector-di-no-create` (roadmap "Next: round 19", item 5; `backlog.md` "round-19 candidates" 1; architecture §25 R19-5).
Dependencies: round 18 `aurelia1-inspector-di` (the same DI functions in `src/hook/install.ts`; its Aurelia 1 path already reads without `container.get`).

## What Changes

- The Aurelia 2 Dependency injection section shows a dependency's instance only when the container already holds it; it never calls `container.get`.
- A transient, callback, not-yet-created singleton or resolver-key dependency shows its name, key and providing container and no instance.

Aurelia 1: unchanged (round 18 already reads this way).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `di-introspection`: ADDED "Dependencies are read without creating instances".

## Impact

`src/hook/di.ts` (`existingInstance`, `strategyOf` moved from `services.ts`), `src/hook/services.ts` (imports `strategyOf`), `src/hook/install.ts` (`extractEnhancedDependencies`), `tests/hook-di.spec.ts`. User guide "Dependency injection" (one sentence: instances shown are the ones the app already created); Antora `components.adoc`.
