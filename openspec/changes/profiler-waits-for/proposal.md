## Why

A slow activation in the Profiler shows "loading() · waiting 1.9 s", and somewhere else a request row; the user lines them up by eye to learn that the hook waited for `GET /users/1.json`. The profile already knows which hook started which request and when each hook was waiting; it only never says so.

Roadmap feature id: `profiler-waits-for` (roadmap "Next: round 28", item 3; backlog #109). Dependencies: none.

## What Changes

- A hook or router-hook detail lists "waits for GET /users/1.json (1900 ms)" for each request it started that was still open during its waiting time, longest first, at most three plus "and n more".
- The component's activation detail repeats the longest one; the Ranked row's `aria-label` and detail add "waits for n requests".
- Panel only; saved profiles work unchanged. Aurelia 1 and 2.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: ADDED "What a hook waits for".

## Impact

`src/shared/profile.ts` (new pure `waitedFor`), `src/panel/tabs/profiler-tab.ts` (hook, activation and Ranked text), unit and e2e specs, guide Profiler, Antora `profiler.adoc`. No hook change, permission, dependency or pre-hook byte.
