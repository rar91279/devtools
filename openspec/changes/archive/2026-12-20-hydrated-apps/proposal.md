## Why

User decision of 2026-12-19 (round 74): SSR/hydration inspection. Aurelia 2 has no official SSR package, but `Aurelia.hydrate({ host, component, ssrScope })` is in `@aurelia/runtime-html` since rc.0. Checked in the fixture's `@aurelia/runtime-html` 2.0.0-rc.2 (`src/aurelia.ts:108-117`; `~/Code/aurelia-core` and `../aurelia-core` are not on this machine): `hydrate()` builds an `AppRoot` and activates it without `start()`, so it never sets `host.$aurelia` and never fires `au-started`. The pre-hook records apps from `au-started` and `src/hook/apps.ts:21-25` falls back only to `el.$aurelia`, so a hydrated app is not in the panel: no tree, no Overview card. The root controller does carry `$au` on its host and the manifest as its public `ssrScope` (`templating/controller.ts:83,261-263`).

Feature id: `hydrated-apps` (round 74 item 3). Dependencies: item 1 `chrome-151-promises` (hook headroom). No new package: the fixture page uses the `hydrate()` already in the fixture's `aurelia` dependency.

Aurelia 1: not supported in this version; Aurelia 1 has no `hydrate()` (its server rendering was never released as a stable package), so nothing changes there.

## What Changes

- When no app started through `start()`, the app list also takes each element whose `$au` custom-element controller has no parent and is hosted on that element (a root that `hydrate()` made). Its record has the shape other code reads: `aurelia: { root: { controller, host }, container }`.
- `AppSummary` gets `hydrated?: true` when the root controller has an `ssrScope`; the Overview card header shows the muted word "Hydrated", as it shows "Not started". `aurelia_read` area `apps` carries the flag with no extra code.
- Fixture: a committed page `hydrate.html` in the Aurelia 2 fixture with pre-rendered markup, a hand-written manifest and `hydrate()` (new Vite entry in `vite.config.ts`; `package.json` untouched).

## Capabilities

### Modified Capabilities
- `aurelia-detection`: hydrated apps are found.
- `overview-tab`: the "Hydrated" word.

## Impact

`src/hook/apps.ts`, `src/hook/install.ts` (`getApps` adds `hydrated`), `src/shared/types.ts` (`AppSummary.hydrated?: true`), `src/panel/tabs/overview-tab.ts|html`; `e2e/fixtures/aurelia-app/hydrate.html`, `e2e/fixtures/aurelia-app/src/hydrate.ts`, `e2e/fixtures/aurelia-app/vite.config.ts` (input list; rebuild before e2e, `dist-prod` too); unit `tests/hook-apps.spec.ts` (or the spec that covers `getAppRecords`), `tests/overview-tab.spec.ts`; new e2e `e2e/tests/hydrated-app-devtools.spec.ts` (written, QA runs); `docs/user-guide.md` (Overview, a short "Server-rendered apps" note), Antora `overview`, `docs/team/aurelia-capabilities.md` (the hydrate fact). Hook: about +210 bytes (prototype on HEAD). No new dependency or permission; pre-hook unchanged.
