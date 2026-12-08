## Why

The Aurelia 1 parts of the Timeline are spread through `src/hook/timeline.ts`, which makes every v1 Timeline change risky (backlog #47 waited for a v1 Timeline change to carry the move). That change is here: on Aurelia 1 the "Navigated to" row has no Trigger, so the user cannot tell a Back or Forward from a link click or code, which Aurelia 2 rows show.

Roadmap feature id: `v1-timeline-module` (roadmap "Next: round 25", item 5; closes backlog #47 and the Aurelia 1 navigation Trigger gap listed in the guide's "Aurelia 1 differences"). Dependencies: after `v1-router-hook-owners` and `v1-app-start-profile`, so the v1 recording-cost baseline is taken on their final wraps.

## What Changes

- Behaviour-neutral move: every Aurelia 1 part of the Timeline goes into `src/hook/v1-timeline.ts` (`createV1Timeline(ctx)`), called from `createTimeline`. Own commit.
- Aurelia 1 navigation rows get a Trigger: "back or forward" when aurelia-router reports Back or Forward at `processing`, none for the first navigation or a refresh, else "link or code"; shown in the Event section and tooltip as on Aurelia 2, and carried to Router History. (Built this way after task 3.1: Back's `popstate` reaches the hook only after the whole navigation, so the planned `popstate` window could not work.)

## v1 behaviour

Aurelia 1 only; Aurelia 2 code paths are untouched.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED "Aurelia 1 navigation trigger", "Aurelia 1 Timeline module".

## Impact

`src/hook/timeline.ts` (v1 parts out), new `src/hook/v1-timeline.ts`, `src/hook/router-v1.ts` (`v1NavigationEvent` trigger argument), unit tests (existing ones unchanged), e2e on the Aurelia 1 fixture; user guide. No permission, dependency or pre-hook byte; no hook method added.
