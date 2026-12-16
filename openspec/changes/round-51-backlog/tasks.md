# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs last in round 51. Commit each finished task.

## 1. Router without a router

- [x] 1.1 Failing tests "No router" (`tests/router-tab.spec.ts`) and "Hook answer" (`tests/hook-router.spec.ts`, v2 and v1 records).
- [x] 1.2 Design D1; grep every `routerLoad` / `load(` caller; 1.1 passes; existing Load tests stay green.
- [x] 1.3 E2e: on a fixture page without a router (the v2 fixture's `frames.html` child or a plain page the fixture serves; no new fixture code if one exists, else record why it is unit-only), Load shows "This page has no router.".

## 2. Bounded pending requests

- [x] 2.1 Failing fake-clock tests "No entry comes" and "Late entry within the wait" in `tests/hook-requests.spec.ts`.
- [x] 2.2 Design D2; 2.1 passes; the request join tests stay green.

## 3. Check

- [x] 3.1 Results filled; `openspec validate round-51-backlog --strict`.
