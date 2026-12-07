# Tasks

Behaviour-neutral refactor. Record the baseline first (`bun test` count, `sha256sum dist/build/prehook.js` after `bun run build`). Every group ends with `bun test` and `bun run lint` green. E2E headless only; never `HEADED`; never ports 4180/4181.

Starts after `hook-value-modules`.

## 1. DI module (D1, D4)

- [ ] 1.1 Move the DI block into `createDISnapshots(deps)` (one commit, bodies unchanged except `deps.`); list the captured names in the commit body.
- [ ] 1.2 `grep -rln "_resolvers\?\b" src/hook` lists only `src/hook/v1.ts`; `e2e/tests/prehook.spec.ts` green.
- [ ] 1.3 `tests/hook-di.spec.ts` (including the round 19 `container.get` spies) and the services and router unit specs pass unchanged.

## 2. Template and extras modules (D2, D3)

- [ ] 2.1 Move the template block into `createTemplateSnapshots(deps)` (one commit).
- [ ] 2.2 Move lifecycle hooks, computed properties and route info into `component-extras.ts` (one commit).

## 3. Proof

- [ ] 3.1 `bun test`: the baseline count; no existing test edited.
- [ ] 3.2 `bun run build`; `dist/build/prehook.js` byte-identical to the baseline.
- [ ] 3.3 Full Playwright suite, headless, green; `e2e/docs/screenshots.spec.ts`: only timestamp or bundle-hash noise (reverted).
- [ ] 3.4 Sync `openspec/specs/di-introspection` from this change.
- [ ] 3.5 `wc -l src/hook/install.ts` in the commit body.
- [ ] 3.6 Senior Engineer review: moved blocks shown as moved, no behaviour change, no `_resolvers` outside `v1.ts` (comments included).
