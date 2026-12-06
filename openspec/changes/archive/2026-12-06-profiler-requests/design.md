# Design

## Context

Facts (`profiler-rethink.md` §4.1, spike S3 and S5 in `architecture.md` §17.6): Resource Timing has no initiator; cross-origin entries without `Timing-Allow-Origin` have zero phase timings; the buffer holds 250 entries by default (we use a `PerformanceObserver`, never `setResourceTimingBufferSize`); `@aurelia/fetch-client` registers `IFetchFn` as the global `fetch` at its first resolve and calls it after its interceptors; `AsyncContext` is not available.

S3 measured, in Chrome, Resource Timing `startTime` 0.2-0.3 ms after the `fetch` call and `responseEnd` 0.3-0.4 ms before the fetch promise settled; an async request interceptor delayed the real fetch 31 ms after `HttpClient.fetch`. The live `HttpClient` class is the key of its resolver after the app's first `resolve(IHttpClient)`, reachable with `findResolver(container, 'HttpClient')` without resolving. S5 showed that a poll every second made one activity per request and a 50 ms poll kept one activity open for as long as it polled.

## Decisions

**D1 Wrappers.** At Record: `window.fetch`, `XMLHttpRequest.prototype.open` (stores method and URL on the instance in a `WeakMap`) and `send` (records the start; `loadend` records the end and status), and `HttpClient.prototype.fetch` when `findResolver(root, 'HttpClient')` finds the class key (checked again at each component creation while recording, because apps usually resolve their client in a constructor, before the hook that fetches). At Stop each is restored when it is still ours (round rule). When `IFetchFn` was first resolved while recording (always with Reload and profile), the app keeps our `fetch` wrapper after Stop; it is a pass-through behind one flag.

**D2 Record.** At the call: `{ id, kind: 'request', label: '<METHOD> <path>', start, request: { method, url, via } }`, where `url` is absolute (resolved against `location.href`, or against the client's public `baseUrl` for `HttpClient`) and `<path>` is pathname plus search, shortened to 80 characters. End: the response promise settling (`endsAt: 'headers'`) until a Resource Timing entry replaces it (`endsAt: 'response-end'`). Status from the response, `failed: true` on a network error or rejection.

**D3 Attribution.** `by = { spanId: owner().spanId, how: 'in' }` when the owner stack is not empty at the call. Else, when exactly one `hook`, `router-hook`, `activate` or `deactivate` span is waiting at that moment, `how: 'probably'` with that span. A waiting span with a waiting descendant (an `activate` waiting for its `binding`) does not count. Else no `by`. A `fetch` call that arrives while a `HttpClient` record for the same URL is pending (captured `IFetchFn`) merges into that record instead of making a second one.

**D4 Timing join.** A `PerformanceObserver({ type: 'resource' })` runs while recording. A `fetch` or XHR record takes the entry with the same URL whose `startTime` is within 5 ms of its call; a `HttpClient` record takes the first unclaimed entry with the same URL that starts after its call (no fixed window, because interceptors delay it). With an entry: `end = responseEnd`, `timing = { connect: connectEnd − domainLookupStart, waitingForServer: responseStart − requestStart, download: responseEnd − responseStart }`, or `'hidden'` when `requestStart` is 0. Without one (opaque, blocked, not yet delivered at Stop): `endsAt: 'headers'`.

**D5 Activities.** A request with `by` belongs to its owner's activity and keeps it open while in flight. A request without `by` joins the open activity if there is one (as a top-level row) but does not keep it open; with no activity open it goes into `otherRequests` and opens nothing.

**D6 Fixture.** `user-detail` gets `loading(params)` that awaits `resolve(IHttpClient).fetch('/users/' + id + '.json')` before setting `name` (the `fail` route keeps its throw first); `public/users/1.json` and `2.json` hold `{ "name": "…" }`. The page shows the name. Existing e2e that read `user-detail` still pass.

## Copy

No UI copy in this item (rows and detail lines are in `profiler-waterfall`). Labels stored: "GET /users/1.json".

## Aurelia 1 and 2

Aurelia 2 only in round 11 (the profiler does not record on Aurelia 1); the wrappers themselves are framework-agnostic for round 12.

## Risks

- `fetch.toString()` and identity checks see our wrapper while recording; restored at Stop, documented.
- Interceptor-delayed requests to the same URL in quick succession may swap timings; the record keeps its own call time and status, only the timing entry can swap.
- Service-worker responses have Resource Timing entries with `workerStart`; treated like any other.
