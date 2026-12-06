# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Wrappers and records

- [x] 1.1 `hook-requests` unit: `fetch` called inside a wrapped `loading()` gets `by: { how: 'in' }`; after Stop `window.fetch` is the original; a wrapper added after ours is kept.
- [x] 1.2 Unit: XHR `open`/`send`/`loadend` record method, URL, status; a network error sets `failed: true`.
- [x] 1.3 Unit with `@aurelia/fetch-client`: the registered `HttpClient` class is found without resolving; an interceptor delay of 30 ms still joins the right timing entry; a captured `fetch` call merges into the `HttpClient` record.

## 2. Timing and attribution

- [x] 2.1 Unit with fake entries: a matched entry ends at `responseEnd` with the three phases; `requestStart` 0 gives `timing: 'hidden'`; no entry gives `endsAt: 'headers'`.
- [x] 2.2 Unit: one waiting hook gives `how: 'probably'`; two waiting hooks give no `by`.
- [x] 2.3 Unit: a 50 ms poll while no activity is open goes to `otherRequests` and opens nothing; a request with `by` keeps its activity open until it ends.

## 3. Fixture, e2e, docs, build

- [x] 3.1 Fixture: `user-detail` `loading()` fetches `/users/<id>.json` through `IHttpClient`; add the JSON files; rebuild `dist` and `dist-prod`; normalize `bun.lock` if touched (no `private-registry.example` URLs).
- [x] 3.2 E2E: Record on `/`, navigate to `/users/1`, Stop: the snapshot has `GET /users/1.json` with `by` naming `user-detail` `loading` (read through the hook until item 3 draws it).
- [x] 3.3 Sync `openspec/specs/profiler-recording`; user guide Profiler "Requests" (what is measured, "probably", hidden timings, wrappers visible while recording).
- [x] 3.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
