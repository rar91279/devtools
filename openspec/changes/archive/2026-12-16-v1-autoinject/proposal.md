## Why

User decision (2026-12-16): "@observable and @autoinject for Aurelia1 are key feature that hould be build, plan next round with both". Roadmap "Next: round 54", order 1. Depends on nothing. Builds before `observable-properties` because it turns the v1 fixture's `profile-card` into the shape tsc emits, which `observable-properties` then extends.

Reading the code and aurelia-dependency-injection 1.x (`e2e/fixtures/aurelia1-app/node_modules/aurelia-dependency-injection`), not run yet:

- `@autoinject` sets `Type.inject` when the class is decorated (module load), from `metadata.getOwn('design:paramtypes', Type)`, dropping a trailing `Object`. tsc applies `__metadata("design:paramtypes", …)` before `autoinject()`, so `inject` exists before the first resolution. Parameter decorators (`@lazy(X)`, `@all(X)`, `@optional()`, `@parent`, `@factory(X)`, `@newInstance()`, `@inject(Lazy.of(X))` on a parameter) call `autoinject(target)` and then replace one index with a resolver. So the hook's `v1InjectKeys` (`src/hook/v1.ts:106`, own `inject` of each class in the chain, array or function, used by `extractV1DISnapshot`) most likely already lists an `@autoinject` class correctly. Measured first (task 1.1).
- One real gap: `Container._createInvocationHandler` reads `design:paramtypes` directly when `fn.inject === undefined` (no `inject` anywhere in the chain). tsc emits that metadata for every class with any class decorator (`@customElement`, `@useView`, `@inlineView`, …), so such a class gets its constructor arguments without `@autoinject`, and the hook lists no dependencies for it today.
- The legacy hook method `getDependencies` (`extractDependencies`, `src/hook/di-snapshot.ts:58`) reads `Type.inject` directly but no view calls it (only `tests/sidebar-debug-host.spec.ts`); it is left as is.
- The fixture uses only `static inject`, so nothing guards `@autoinject` today.

## What Changes

- `v1InjectKeys` mirrors Aurelia's fallback: when `Type.inject === undefined`, it returns `Reflect.getOwnMetadata('design:paramtypes', Type)` (only when `Reflect.getOwnMetadata` is a function, inside the existing `try`), with no chain walk, as Aurelia does. Every v1 DI view built on it (component Dependencies in the panel, Elements pane and Sources pane, "Which container answers each dependency", Show in Services) then lists those keys.
- Fixture: the v1 `profile-card` becomes `@autoinject` with a `@lazy(ApiClient)` parameter, written exactly as tsc 5 emits it with `experimentalDecorators` and `emitDecoratorMetadata` (inline `__decorate`, `__metadata`, `__param` helpers), so the page has real `design:paramtypes` without a TypeScript build step or a new dependency.
- If task 1.1 finds `@autoinject` itself is not listed, the fix goes into `v1InjectKeys` (shared by every v1 DI view) before anything else.

## Capabilities

### Modified Capabilities
- `di-introspection`: Aurelia 1 dependencies also come from `@autoinject` classes, parameter decorators and `design:paramtypes` metadata.

## Impact

- `src/hook/v1.ts` (`v1InjectKeys`, about two lines), `tests/` (unit next to the existing v1 dependency tests), `e2e/fixtures/aurelia1-app/src/components/profile-card.js`, one e2e in `e2e/tests/aurelia1-devtools.spec.ts`, the user guide and Antora Dependency injection text.
- No `types.ts` change, no new dependency, permission or manifest change; the pre-hook is not touched. v2 behaviour: unchanged (Aurelia 2 has no `@autoinject`; `design:paramtypes` is not read there). v1 behaviour: fixed (dependencies of metadata-only classes) and guarded (`@autoinject`).
- `e2e/fixtures/aurelia-app/package.json` is not touched.
