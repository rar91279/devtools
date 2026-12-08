# Design

## Context

HEAD `6eca505` (names binding, lines not).

- `requests.ts`: `begin` and `track` record a request while recording; `applyEntry` joins a Resource Timing entry and sets `endsAt: 'response-end'`; an unjoined request ends at the headers (`endsAt: 'headers'`). `install`/`uninstall` wrap `fetch`, XHR and `HttpClient.fetch` through `patches.wrap`.
- `profiler.ts` `finish(span)` is the one place hook, router-hook and request spans close; `MAX_ACTIVITY_MS` (30 s) cuts an activity.
- `performance-track.ts` writes `performance.measure` entries on Events, Components, Router, Store and Messages; the Profiler and the track share the clock (`performance.now`).
- Both fixtures' `user-detail` read with `response.json()`.

## Decisions

**D1 Body read wrappers.** In `install`, wrap `json`, `text`, `arrayBuffer`, `blob` and `formData` on the page's `Response.prototype` through `patches.wrap` (restored with the other patches). `track` stores each recorded fetch's response in a `WeakMap<Response, Pending>`. A wrapped read on a tracked response records `start` at the call and `end` when its promise settles (fulfilled or rejected; the page's result or error is passed on unchanged); any other response costs one `WeakMap` miss. Only the first read of a response counts (a second read rejects in the page anyway).

**D2 Span end.** A request with `read` ends at `max(responseEnd or headers, read.end)` and keeps `endsAt` for the download; the activity counts a pending read like a pending hook, so it stays open until the read settles or `MAX_ACTIVITY_MS` cuts it. A read that settles after the activity closed is dropped.

**D3 Track mirror.** `ProfilerDeps` gains `track`; `finish` calls `track.span(...)` for kinds `hook`, `router-hook` and `request` when the track is on: hooks on Components (`<component> <hook>`, nested by time inside the activation entry), router hooks on Router (inside the navigation entry), requests on the new Requests track (`<METHOD> <path>` using the existing request label; properties method, status, started by, read ms; never query values beyond the existing label, never bodies). Nothing is written while the Profiler is not recording.

**D4 Types and files.** `RequestInfo` gains `read?: { start: number; end: number }`; `profile-file.ts` `isRequest` checks two finite numbers with `end >= start` when present; no version change.

**D5 Waterfall.** The request bar draws the read segment lighter after the download part; the detail adds "read <ms> ms". The e2e asserts the segment exists and ends at or after the download, not its length.

## Measurement

Recording cost (500 counter clicks, median of 7, two runs) with the Profiler recording, and with the Profiler recording plus the Performance track on, before and after, within run noise. With neither on, no wrapper is installed: the same code path as before.

## Risks

- Activities get longer when an app reads late; capped by the 30 s cut.
- A `json()` promise that never settles must not hold the activity past `MAX_ACTIVITY_MS` (unit-tested).

## Results

- **D1** as designed: `requests.ts` wraps the five body reads on `page.Response.prototype` through `patches.wrap`; `track` stores each recorded fetch or `HttpClient` response in a `WeakMap<Response, span>` (replaced at uninstall), and the first read on it calls the new sink method `read(span)`, which returns the settle callback. The page gets the original promise back.
- **D2**: the activity hold and the "closed activity" check live in `profiler.ts` `readBody`. Only an owned request (not a free one) holds its activity, the same rule as the request itself. The span end is extended at snapshot time (`max(end, read.end)`), because the Resource Timing join can still move `end` after the read.
- **D3**: `finish` writes hook and router-hook spans at once. A request entry waits one `setTimeout(0)`: a body read starts in the microtasks after the response settles, so if one started, the entry is written when it settles (with the read time), otherwise at the timeout. "Started by" is the owner's `<component> <hook>`, taken at the request start only while the track is on. Colours: hooks primary-light, router hooks secondary-light, requests tertiary-light, failed ones error.
- **D5 deviation**: the segment is as long as the read (call to settle) and ends at the bar end, not "from the download end": the download end is not kept once the span is extended, and the read call usually comes at the headers, before the download ends. The waterfall shows a "Reading the body" key while a row has one, and the row label also says "read X ms". The detail says "read 0.0 ms" too, rather than hiding a fast read.
- **Spec deviation**: the e2e scenario "User detail in Chrome" named `user-detail` `binding`/`attaching` on Components, but neither fixture's `user-detail` has those hooks (no fixture change was planned). The scenario now checks the router hook and the request on both fixtures and that nothing is written after Stop; Components entries for hooks are covered by the unit test.
- Measurements are in tasks.md 1.1 and 4.4: within run noise.
