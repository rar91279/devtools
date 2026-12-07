# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. Start only after round 20 has landed (`component-info.ts`, `expression.ts` exist). E2E headless (`bun run build`, then `bun x playwright test --config=e2e/playwright.config.ts <spec>`), never `HEADED`, never ports 4180/4181. Record the unit test count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical.

## 1. Scope module

- [x] 1.1 Unit (`tests/hook-scope-chain.spec.ts`): `scopeOf` for `_scope`, `s` and v1 `source`.
- [x] 1.2 Unit: `whereIs` agrees with the real `Scope.getContext` (override vs binding context in one frame, past a boundary, ancestor 1); the v1 version agrees with a copy-checked `getContextFor` on plain objects.
- [x] 1.3 Implement `src/hook/scope-chain.ts` D1.

## 2. Frames

- [x] 2.1 Unit: v2 CE in a repeat inside app gives `component`, `repeat`, `component`; repeat rows include `user`, `$index`, `$first`, `$length`, not `__items__`; app `beyondBoundary`; `hidden` for a shadowed `user`; `with` frame labelled `with.bind="address"` from the parent binding.
- [x] 2.2 Unit: v1 boundary by `__parentOverrideContext`, repeat frame by own `$index` with the item local, `Context object` otherwise.
- [x] 2.3 Implement D2-D4 and hook method `getScopeChain` (types in `src/shared/types.ts`, debug host method).

## 3. Repeat context and getFromScope

- [x] 3.1 Unit: the failing case first: v2 `overrideContextOf` for a CE in a repeat returns `user` and `$index` (today empty); v1 includes `user`; the `{ kind: 'context' }` log root resolves to the same frame.
- [x] 3.2 Unit: `getFromScope` returns the override-context value when both contexts of a frame have the name.
- [x] 3.3 Implement D5 and D6; the sidebar binding-context pseudo component uses the same frame.

## 4. Section UI

- [x] 4.1 Unit (`tests/inspector-view.spec.ts`): hidden with one frame; intro copy for component and node; labels, tags, divider, `hidden` tag; Select selects the frame's component; state notice retry.
- [x] 4.2 Implement D7 (`inspector-view.ts|html`, `src/sidebar/styles/inspector-internals.css`), getters in the view-model for template expressions.

## 5. E2E and docs

- [x] 5.1 E2E v2 (default and production builds): user-card #2 Repeat context shows `user` and `$index` 1; Scope chain lists `repeat.for="user of users" · item 2 of 4` and `app view-model`.
- [x] 5.2 E2E v1: user-card #2 Repeat context shows `user`.
- [x] 5.3 User guide: Scope chain paragraph; Repeat context sentence updated.

## 6. Check

- [x] 6.1 Sync main specs from the deltas; `openspec validate scope-chain --strict`.
- [x] 6.2 `bun test` (baseline + new), `bun run lint`, `bun run build`; pre-hook byte-identical; drift checks §27.3 first two lines.
- [x] 6.3 Full Playwright suite once, Aurelia 1 specs three times; docs screenshots: changes only where the inspector shows Repeat context.
- [x] 6.4 Senior Engineer review (reviewed and approved in the round 21 workflow, 2026-12-07).
