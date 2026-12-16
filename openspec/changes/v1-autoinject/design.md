## Context

Contracts: architecture section 4 (pull through `inspectedWindow.eval` calling `getEnhancedDISnapshot`; the v1 answer comes from `extractV1DISnapshot` in `src/hook/di-snapshot.ts`, whose keys come from `v1InjectKeys(v1ComponentType(controller))` in `src/hook/v1.ts`). No new `types.ts` entries. Every v1 DI view reads that one list: the inspector's Dependency injection section on all three surfaces (shared `inspector-view`), the container column ("Which container answers each dependency") and Show in Services. The Services tab lists container registrations, not a class's keys, so it needs no change: an `@autoinject` service is registered like a `static inject` one.

Aurelia 1 facts (aurelia-dependency-injection 1.x, read from the fixture's `node_modules`):

- `autoinject(target)`: if `target` has no own `inject`, sets `target.inject = metadata.getOwn('design:paramtypes', target).slice()` and drops a trailing `Object`. Runs at decoration, so `inject` is set at module load.
- Parameter decorators (`lazy`, `all`, `optional`, `parent`, `factory`, `newInstance`, `inject` with a numeric index) call `getDecoratorDependencies(target)` (that is `autoinject(target)`), then set `inject[index]` to a resolver whose key is in `_key` (`NewInstance` keeps `key`), which `v1ResolverKey` already names.
- `Container._createInvocationHandler(fn)`: if `fn.inject === undefined` it uses `metadata.getOwn('design:paramtypes', fn) || []` with no chain walk; otherwise it concatenates the own `inject` of `fn` and each base class (what `v1InjectKeys` does).
- `aurelia-polyfills` (loaded by `aurelia-bootstrapper` before any app module) defines `Reflect.metadata`, `Reflect.defineMetadata` and `Reflect.getOwnMetadata`, which tsc's `__metadata` helper and aurelia-metadata use.
- A build that emits no decorator metadata (esbuild, Vite without a metadata plugin) leaves `@autoinject` classes with an empty `inject` in the app itself; the extension shows what Aurelia will inject, so an empty list is correct there.

## Decisions

**D1 Measure before changing anything.** On the v1 fixture with the new `profile-card` (D3): in the page, read `ProfileCard.inject` (expected `[EventAggregator, Lazy]` before the card is shown, which proves `inject` exists before the first resolution), then show the card and read `__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getEnhancedDISnapshot(<profile-card key>)`. Expected: `EventAggregator` answered by Root with the existing instance, and `Lazy.of(ApiClient)`. Record in Results. If a key is missing, the fix goes into `v1InjectKeys` first and the Results say which step failed.

**D2 Metadata fallback in `v1InjectKeys`.** Before the chain walk, when `Type.inject === undefined` (no `inject` on the class or any base class), return `Reflect.getOwnMetadata('design:paramtypes', Type)` when `typeof Reflect.getOwnMetadata === 'function'` and the result is an array, else `[]`. Same rule as `_createInvocationHandler`, so the list is what Aurelia passes to the constructor. Cost: one property read and at most one metadata lookup per DI read, no allocation when `inject` exists. The existing `try` keeps a throwing polyfill from breaking the read. Rejected: dropping a trailing `Object` here (Aurelia does that only inside `autoinject`; a metadata-only class really gets `Object` resolved); reading `design:paramtypes` when `inject` exists (Aurelia ignores it then).

**D3 Fixture `profile-card` in tsc output shape.** The v1 fixture is plain JS bundled by webpack with no TypeScript loader, and adding one is a new build path. Instead `profile-card.js` is written as tsc 5 emits

```ts
@autoinject()
export class ProfileCard {
  constructor(private ea: EventAggregator, @lazy(ApiClient) private getApi: () => ApiClient) {}
}
```

with `experimentalDecorators`, `emitDecoratorMetadata` and `target: es2017`: the inline `__decorate`, `__metadata` and `__param` helpers copied verbatim from tsc output, `let ProfileCard = class ProfileCard { … }`, and `ProfileCard = __decorate([autoinject(), __param(1, lazy(ApiClient)), __metadata('design:paramtypes', [EventAggregator, Function])], ProfileCard)`, then `export { ProfileCard }`. That is the byte shape a real TypeScript v1 app ships, sets real `design:paramtypes` through `Reflect.metadata`, and needs no new dependency. A one-line comment above names the TypeScript source and the compiler options. The constructor keeps the existing `rows` and `bind()`; it stores `ea` and `getApi` and never calls `getApi`, so `Lazy` registers nothing and the Services tab counts do not move. `EventAggregator` is already a root singleton. `profile-card` is shown only on `?profile` after "Show profile card", so the always-on pages and their component counts do not change. Rejected: a precompiled `.ts` source plus a generated `.js` (two files that drift, and the generator is a build step); `Reflect.defineMetadata` written by hand (not what a user app contains); a new fixture component (moves the tree counts other specs assert).

**D4 Tests.** Unit tests next to the existing v1 dependency tests (find them with `grep -rn "v1InjectKeys\|Static inject function" tests`), with `Reflect.getOwnMetadata` stubbed on `globalThis.Reflect` and restored in `afterEach`: metadata-only class; `@autoinject` shape (own `inject` set from metadata, metadata not read again); parameter decorator replacing one index with `Lazy.of`; subclass with no own `inject` whose base is `@autoinject` (the base's keys, and no metadata read because `inject` is inherited); `Reflect.getOwnMetadata` missing (empty list, no throw). One e2e in `aurelia1-devtools.spec.ts`: open `/?profile`, "Show profile card", select `profile-card` in the panel: Dependency injection lists `EventAggregator` (Root, instance) and `Lazy.of(ApiClient)`; Show in Services on `EventAggregator` selects its root registration. The Elements and Sources panes render the same `inspector-view`, already covered by its unit tests, so no e2e per pane.

## Risks

- `profile-card` is part of two profiler specs (`profiler-devtools`, `profiler-own-update-time`). The constructor change adds no binding and no update; the developer runs both on the v1 fixture after D3.
- The guide must not promise `@autoinject` on builds without decorator metadata; it says the list is what Aurelia will inject.

## Results

To be filled by the developer: D1 values (`ProfileCard.inject` before first show, snapshot keys and containers), whether `@autoinject` needed a fix beyond D2, unit and e2e names and counts, the two profiler specs, `build/hook.js` size before and after.
