# Design

## Context

`extractEnhancedDependencies` (`src/hook/install.ts`, about line 1704) builds one row per key of `definition.Type.inject` and calls `describeResolved(dep, container.get(key))`. In `@aurelia/kernel` (2.0.0-rc.2, `Resolver.resolve`, `dist/esm/index.dev.mjs` `class Resolver`) strategy 0 returns the held instance, 1 constructs a singleton once, 2 constructs a new transient on every call, 3 calls the registered callback, 4 resolves the first of an array, 5 resolves the alias target; a key that is itself a resolver (`lazy`, `all`, `optional`, `factory`, `newInstanceOf`, `newInstanceForScope`, `resolve`) runs its own `resolve`, which for `newInstanceOf`/`newInstanceForScope`/`factory`/`all` creates instances. `src/hook/di.ts` has `resolverMap` (minifier-safe), `resolverInstance` (instance a resolver holds; v1 `StrategyResolver` with strategy 0), `isInstanceProvider` and `providedInstance`; `src/hook/services.ts` has `strategyOf` (reads `_strategy`, or the one 0-5 integer field in minified builds). The round 18 Aurelia 1 path reads `_resolvers` along `parent` and never calls `container.get`.

## Decisions

**D1 One reader.** `existingInstance(container, key): { instance: unknown } | null` in `di.ts`: for each container along `parent`, the resolver for `key` in `resolverMap(container)`; the first found decides. A strategy 5 (alias) resolver is followed once to its target key's resolver in the same chain. It answers `{ instance: providedInstance(resolver) }` for an `InstanceProvider`, `{ instance: resolverInstance(resolver) }` for strategy 0, and `null` for strategies 1-4, an unknown strategy, no resolver, or a `key` that is itself a resolver (`key?.$isResolver === true`). `strategyOf` moves from `services.ts` to `di.ts` and is exported; `services.ts` imports it.

**D2 Use.** `extractEnhancedDependencies` calls `existingInstance(container, key)` inside the existing `try` and calls `describeResolved` only when it answers an object; `container.get` is no longer called there. Name, key, type, `containerDepth` and `containerInfo` are unchanged (`container.has(key, false)` does not create).

**D3 Unchanged.** `getByName` keeps `x.get(key)`: it fetches framework singletons the hook itself needs (`IEventAggregator`, `ISignaler`, …), which Aurelia creates on first use anyway. The Aurelia 1 path is unchanged.

## Copy

No new text. A dependency without an existing instance shows its name, key and providing container and no instance preview, as a transient already does on Aurelia 1. The user guide's Dependency injection section gets the sentence "The instance shown is the one the app already created; the inspector never creates one."

## Risks

A singleton the component did not resolve through its container (for example injected through `lazy`) shows no instance until the app creates it. That is the truth about the app, not a gap.
