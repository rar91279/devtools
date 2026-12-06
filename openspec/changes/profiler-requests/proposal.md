## Why

A hook that waits 200 ms is a fetch, a timer or a child; the Profiler cannot tell. The user asked for "promises (fetch) measurement" (`profiler-rethink.md` §4). Resource Timing has no initiator, `@aurelia/fetch-client` captures `fetch` once, and the pre-hook has no bytes left, so requests must be wrapped from the full hook while recording and joined with Resource Timing.

Roadmap feature id: `profiler-requests` (roadmap "Next: round 11", item 2; architecture §17 R11-2).
Dependencies: `profiler-activities` (owner stack, activities, snapshot v3).

## What Changes

- While recording: wrappers on `window.fetch`, `XMLHttpRequest.prototype.open/send` and `HttpClient.prototype.fetch` (when registered), restored at Stop when still ours.
- `request` spans with method, URL, status or failure, `by` (`in` from the owner stack, `probably` when exactly one hook was waiting), timing from Resource Timing or `hidden`.
- Requests not started by a hook neither open nor extend an activity; they go into `otherRequests`.
- Fixture: `user-detail` `loading()` fetches `/users/<id>.json` through `@aurelia/fetch-client`.

Out of scope: response body time, `setTimeout` attribution, attribution across `await` (round 12), the panel rows (item 3).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Request spans", "Request attribution", "Request timing", "Request wrappers only while recording", "Other requests".

## Impact

- New `src/hook/requests.ts`, `src/hook/profiler.ts` (request spans, activity open rule), `src/hook/install.ts`, `src/shared/types.ts` (`RequestInfo`), `src/shared/profile.ts` adapter (requests as children of their owner).
- Fixture `e2e/fixtures/aurelia-app`: `src/pages/user-detail.ts`, `public/users/1.json`, `public/users/2.json`; rebuild `dist` and `dist-prod`.
- Tests: new `tests/hook-requests.spec.ts`; e2e `profiler.spec.ts`.
- No new dependency (fetch-client ships with the fixture's `aurelia` package), permission or pre-hook byte.
