## Why

(#97) A Profiler request row ends when the body was downloaded, but the component waits until `response.json()` has read and parsed it, which for a large payload is the bigger part. (#96) In Chrome's Performance panel the Aurelia track shows activations and navigations but not which hook, router hook or request inside them took the time, so you switch between the Profiler and the Performance panel to line them up.

Merged into one change: both change the Profiler's request and hook spans at their one close point (`finish`) and in `requests.ts`, and share one recording-cost measurement; shipping #96 first would put request spans on the track that end at the download and change again with #97.

Roadmap feature id: `profiler-requests-on-track` (roadmap "Next: round 27", item 8; backlog #96 and #97). Dependencies: item 7 (`profiler.ts`, `profile-file.ts`).

## What Changes

- (#97) While the Profiler records, `Response.prototype.json`, `text`, `arrayBuffer`, `blob` and `formData` are wrapped (restored on Stop). A response of a recorded request records when its read was called and settled; the request gets `read: { start, end }`, its bar extends with a lighter "reading the body" segment, its detail adds "read 12 ms", and the activity waits for the read (capped by the existing 30 s activity cut; user decision). A read after the activity closed is not added. XHR and `response.body` stream readers are unchanged.
- (#96) With the Performance track setting on and the Profiler recording, every hook, router-hook and request span the Profiler closes is also written to the Aurelia track: hooks on Components, router hooks on Router, requests on a new Requests track. No new patch; with the Profiler not recording the track is as today (user decision).
- Guide: the Performance track table gains the rows and "Hook, router-hook and request entries appear while the Profiler records."

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: MODIFIED "Request wrappers only while recording"; ADDED "Body read time", "Activity waits for a body read".
- `performance-track`: MODIFIED "Track entry format"; ADDED "Profiler spans on the track".
- `profiler-tab-ui`: ADDED "Body read segment".

## Impact

`src/hook/requests.ts`, `src/hook/profiler.ts` (`finish`, `ProfilerDeps.track`), `src/hook/performance-track.ts` (`TrackName`), `src/hook/install.ts` (passes `track`), `src/shared/types.ts` (`RequestInfo.read`), `src/panel/profile-file.ts`, `src/panel/tabs/profiler-waterfall.ts|html|css`, `profiler-tab.ts`, user guide and Antora. No fixture change. No permission, dependency or pre-hook byte.
