# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [ ] 1.1 Unit (v1 doubles): `router:navigation:processing` then `success` for `users/1` give rows "Navigating to /users/1" and "Navigated to /users/1"; canceled and error give the cancel and failed titles; a redirect gives "(redirected from /old-users)".
- [ ] 1.2 Unit: the end row has `componentName` `user-detail` and `detail.components` "app > user-detail" (D2).
- [ ] 1.3 Unit: `history.pushState` between `processing` and `complete` records no row; outside it records a `pushState` row (D3).

## 2. E2E

- [ ] 2.1 `aurelia1-devtools.spec.ts`: Record, click About then User 1: exactly 2 "Navigating to" and 2 "Navigated to" rows, no `pushState` row; the "Navigated to /users/1" row's Component column shows `user-detail` and clicking it selects `user-detail`. Replace the old option regex.

## 3. Docs, build

- [ ] 3.1 Sync `openspec/specs/timeline-recording`, `timeline-tab-ui`; user guide Timeline and "Aurelia 1 limitations" (Timeline row); Antora `timeline.adoc`, `aurelia-1.adoc`.
- [ ] 3.2 `bun run build`.
