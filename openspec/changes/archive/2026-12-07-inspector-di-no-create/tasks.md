# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

Starts after round 18 `aurelia1-inspector-di` is built.

## 1. Hook

- [x] 1.1 Unit (`tests/hook-di.spec.ts`, Aurelia 2 kernel containers): the six `di-introspection` scenarios; `strategyOf` still reads a minified resolver (existing services tests green).
- [x] 1.2 Implement D1, D2 (`di.ts`, `services.ts`, `install.ts`).

## 2. E2E, docs, build

- [x] 2.1 Existing DI e2e (v2 `service-scope` shows `ScopedCounter`; v1 `counter` and `service-scope`) stays green.
- [x] 2.2 Sync `openspec/specs/di-introspection`; user guide "Dependency injection" sentence; Antora `components.adoc`.
- [x] 2.3 `bun run build`.
