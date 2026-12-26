## Why
After item 1 the Profiler no longer names a wrong handler, but after two quick clicks it names none. Feature: round 97 item 11; finishes points 1 and 6 of the review. Depends on: `hook-headroom-round-97`, `profiler-right-handler`, `profiler-long-frame-row`, and after `watch-names-the-writer` in the use of bytes.

## What Changes
- The profile records which handler ran when, and when the longest script began, so each script gets its true handler.

## Capabilities
### Modified Capabilities
- `profiler-recording`, `profiler-tab-ui`, `agent-tools`.

## Impact
`src/hook/profiler.ts`, `interactions.ts`, types, `profile.ts`, `profile-file.ts`. Measured in a scratch build: +135 bytes in hook.js. Aurelia 1 and 2.
