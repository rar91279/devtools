# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 Unit (Aurelia 1 fakes): array `inject`, static `inject()`, `NewInstance.of(ScopedCounter)` naming, providing container and instance from `_resolvers`, a transient shows no instance, a spy proves `container.get` is never called; DOM-based hierarchy; `version: 1` and no `unavailableReason`.
- [x] 1.2 Implement D1-D3 (v1 reader in `v1.ts` or `v1-di.ts`); `types.ts` contract change.
- [x] 1.3 Unit: `findContainerId` for `service-scope` (own) and `counter` (`root:0`).
- [x] 1.4 Implement D4.

## 2. Inspector

- [x] 2.1 Unit: the DI section lists v1 dependencies; "Show in Services" in the menu and Alt+S on v1; no "Not available for Aurelia 1." in `src`.
- [x] 2.2 Implement D5.

## 3. E2E, docs, build

- [x] 3.1 E2E (`aurelia1-devtools.spec.ts`): `counter` → Show in Services on `EventAggregator` selects it in Root container; `service-scope` → Alt+S selects its container with `ScopedCounter`.
- [x] 3.2 Sync `openspec/specs/di-introspection`, `detection-status-ui`, `component-inspector`, `service-registry-inspection`; user guide "Dependency injection", "Aurelia 1 limitations"; Antora `components.adoc`, `aurelia-1.adoc`.
- [x] 3.3 `bun run build`.
