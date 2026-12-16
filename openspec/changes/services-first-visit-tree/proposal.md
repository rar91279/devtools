## Why

Round 55 QA open defect D1 and manual walkthrough finding J (`docs/team/backlog.md` "## Round 55", last paragraph, and "## Manual walkthrough round 55 (2026-12-16)"); user request, verbatim: "plan the next round". Roadmap "Next: round 56", order 1. Feature id: `services-tab` (round 22). Depends on nothing new.

- **D1 (headless).** The Aurelia 2 Services tab once listed no container at all (" · 0 services", empty tree, no error) when opened right after the page loaded: 2 of about 90 `services-edit-devtools` setups.
- **J (branded Chrome).** After Components › Show in Services right after DevTools opened, the header read "service-scope · 13 services" but the container tree was empty; Refresh filled it, and it then held over reloads. Not reproduced afterwards.

Reading the code (HEAD `e8fb83b0`): `syncVisibility` reads the containers once when the tab is shown (`refresh` → `loadContainers`), `showContainer`/`showRegistration` read them again only when the target id is missing, and the 2 s poll reads only the selected container's registrations. An empty or stale container list therefore stays until Refresh or a `tree-changed` event. D1 and J show different headers, so they may be two causes (an empty `listContainers` answer versus a filled list the tree does not render). Not measured yet.

## What Changes

- Measure first: reproduce both symptoms in a headless e2e loop and record which read answered what before any product edit.
- D1 (certain symptom, built in any case): while the container list is empty, the 2 s poll also reads the containers (one extra eval per 2 s only in that state, none once filled).
- J: the smallest fix in the one place the measurement names (`services-tab.ts`, `tree-view.ts` or the hook's `listContainers`); if J does not reproduce, no change for it and the loop stays as a watch.

Aurelia 1: the same tab and the same read path; checked on the v1 fixture in the loop, works as before otherwise.

## Capabilities

### Modified Capabilities
- `services-tab`: the container tree shows on the first visit without Refresh.

## Impact

- `src/panel/tabs/services-tab.ts` (likely `syncVisibility`, `poll` or `showContainer`), possibly `src/sidebar/components/tree-view.ts` or `src/hook/` `listContainers`, decided by task 1.
- A measurement spec `e2e/tests/services-first-visit-devtools.spec.ts` gated by `SERVICES_LOOP=1` (default: one run as a regular test), unit tests in the services tab spec.
- No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is not touched.
