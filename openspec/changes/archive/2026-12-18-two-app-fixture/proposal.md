## Why

The hook and the tabs handle several apps in one document (`getAppRecords`, "App 1"/"App 2" in Messaging, "Root container (app 2)" in Services), but only unit tests with built snapshots cover it. No e2e page starts two apps, so a real two-app bug would ship unseen. The user approved a two-app fixture on 2026-12-18 (round 63 decision A); it is also the page the Overview tab (round 63 item 3) is tested on.

Feature id: round 63 decision A. Dependencies: none. Build first.

## What Changes

- The v2 fixture starts a second, small Aurelia 2 app in the same document when the URL has `?twoApps`: its own root (`second-app`), one child component, one singleton service and one event aggregator subscription; no router, no store. Only `src/main.ts` and a new `src/second-app.ts` change; `e2e/fixtures/aurelia-app/package.json` is never touched.
- The v1 fixture does the same with `?twoApps` if it is cheap (time box: one hour); if not, the Results say why and the v1 scenarios are dropped.
- One e2e spec, `two-apps-devtools`, in real DevTools on `?twoApps`: Components shows two top-level app roots; Messaging shows one top level per app; Services lists one root container per app; Router shows the first app's routes although the second app has no router.
- Any bug the spec finds is fixed in the same change, test first.

## Capabilities

### New Capabilities
- `multi-app-pages`: what the panel shows when one document runs two Aurelia apps.

## Impact

- `e2e/fixtures/aurelia-app/src/main.ts`, new `e2e/fixtures/aurelia-app/src/second-app.ts`; maybe `e2e/fixtures/aurelia1-app/src/main.js` and a new `second-app.js/html`.
- New `e2e/tests/two-apps-devtools.spec.ts`.
- Product code only if a bug turns up. No dependency, permission, manifest or pre-hook change.
