## Why

Round 78 item 3: the user's decision Q1 of 2026-12-21 ("an agent tool can start the Timeline like the Profiler, stopping only its own recording") with the agent findings 2.4, 3.73 and 3.71 of `docs/team/tab-review-2026-12-21.md`.

- Today `aurelia_timeline_rows` can only say "The Timeline is not recording. Start it in the Aurelia panel.", so an agent cannot record a flow on its own (Effect UI and Svelte agents can).
- 2.4: a Timeline row reaches the agent without `componentId` and `detail`, so the agent cannot follow up on it.
- 3.73: the tool already filters by `layer` internally, but the schema does not offer it.
- 3.71: the Profiler stop result gives per activity only trigger, ms and span count; the agent does not learn where the time went.

## What Changes

- New tool `aurelia_timeline` with `action` `start`, `stop` or `status`, like `aurelia_profiler`: `start` starts a Timeline recording with the layers the panel has chosen (stored), or answers "Already recording"; `stop` stops only a recording the agent started; `status` answers `{ recording, layers }`. The panel's Record button follows (it reads the config the hook holds). A panel Stop ends the agent's claim.
- `aurelia_timeline_rows` rows add `componentId` and `detail`, and the schema offers `layer` (the Timeline layers as an enum).
- `aurelia_profiler` `stop` adds per activity `slowest`, the longest span `{ kind, label, name?, componentId?, ms }`, and the slow interactions of the recording (`type`, `target`, `componentName`, `ms`), masked.
- "Tools write only one property" changes: a tool may now also start and stop a Timeline recording.
- No UI change; Aurelia 1 and 2.

## Capabilities

### Modified Capabilities
- `agent-tools`: Timeline recording tool, richer rows, layer filter, slowest span and slow interactions in the Profiler stop result.

## Impact

`src/hook/agent-tools.ts`, `src/hook/install.ts` (the agent's claim ends when the panel stops the Timeline, like `stopProfiling`); unit `tests/hook-agent-tools.spec.ts`; e2e (written, QA runs) `e2e/tests/agent-tools-devtools.spec.ts`; docs `agent-tools.adoc`, `docs/user-guide.md` Agent tools and Timeline. `build/hook.js` about +600. No dependency, permission or manifest change.
