## ADDED Requirements

### Requirement: Request spans
While profiling, each `fetch` call, each `XMLHttpRequest` send and each `HttpClient.fetch` call SHALL produce one `request` span with method, absolute URL, label "<METHOD> <path>", start, end, and status or `failed: true`. A `fetch` call made by an `HttpClient` already recorded for the same URL SHALL not produce a second span.

#### Scenario: Fetch in a hook [unit]
- **WHEN** `fetch('/users/1.json')` is called inside `user-detail`'s `loading()` while profiling
- **THEN** a `request` span "GET /users/1.json" with status 200 is recorded

#### Scenario: Fetch client [unit]
- **WHEN** the app calls `httpClient.fetch('users/1.json')` with base URL `/api/` and a 30 ms request interceptor
- **THEN** exactly one span for `/api/users/1.json` is recorded

### Requirement: Request attribution
A request SHALL carry `by: { spanId, how: 'in' }` when it was started synchronously inside a wrapped hook (top of the owner stack). Otherwise, when exactly one hook or activation span was waiting at its start, it SHALL carry `how: 'probably'` with that span; otherwise no `by`. A waiting span that is an ancestor of another waiting span (an `activate` waiting for its `binding`) SHALL not count as a second candidate.

#### Scenario: Probably [unit]
- **WHEN** a request starts after the first `await` in `loading()` while only that hook is waiting
- **THEN** its `by` names that `loading` span with `how: 'probably'`

#### Scenario: Two candidates [unit]
- **WHEN** a request starts while two hooks are waiting and none is running
- **THEN** it has no `by`

### Requirement: Request timing
While profiling, Resource Timing entries SHALL be observed with a `PerformanceObserver` and joined to requests: a `fetch` or XHR record within 5 ms of its call, an `HttpClient` record with the first unclaimed entry for its URL after its call. A joined request SHALL end at `responseEnd` and carry `connect`, `waitingForServer` and `download`, or `timing: 'hidden'` when `requestStart` is 0. An unjoined request SHALL end when its response promise settles, with `endsAt: 'headers'`.

#### Scenario: Hidden timing [unit]
- **WHEN** a cross-origin entry without `Timing-Allow-Origin` (zero `requestStart`) is joined
- **THEN** the request has `timing: 'hidden'` and ends at its `responseEnd`

### Requirement: Request wrappers only while recording
The `fetch`, `XMLHttpRequest` and `HttpClient.fetch` wrappers and the observer SHALL be installed at Record and removed at Stop, each restored only while it still holds our wrapper; a wrapper kept by the app (captured `fetch`) SHALL do no work beyond one flag check.

#### Scenario: Restored [unit]
- **WHEN** recording stops
- **THEN** `window.fetch` and `XMLHttpRequest.prototype.send` are the originals

### Requirement: Other requests
A request without `by` SHALL not open an activity and SHALL not keep one open. With no activity open it SHALL be stored in the snapshot's `otherRequests`; with one open it SHALL be added to that activity as a top-level span.

#### Scenario: Polling [unit]
- **WHEN** the page polls every 50 ms for 1 s while profiling and nothing else happens
- **THEN** the snapshot has no activity and 20 `otherRequests`

#### Scenario: Owned request keeps it open [e2e]
- **WHEN** the user records on `/` and navigates to `/users/1` on the v2 fixture
- **THEN** the navigation's activity contains `GET /users/1.json` with `by` naming `user-detail`'s `loading` span
