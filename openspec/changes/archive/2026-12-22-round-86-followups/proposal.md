## Why

Round 86 QA left two product defects and three review points open (`docs/team/roadmap.md`, "Round 86 QA"):
- D2: in a visible Chrome window the Profiler split pane at 360 px moves 22 px on the first ArrowDown, then 16 px (profiler:380 fails headed). The first step turns the px start into a ratio against a stale measured size (559 px while the box is 603 px).
- D3: a full page load that the hook catches live while recording is titled "Navigated to /users/1 (redirected from /old-users)" instead of "Page loaded at /old-users → /users/1" (router-devtools:185, 3 of 3 under `SLOW=4`). Router History already says "Page loaded".
- Ponytail 3: a late Services poll answer can overwrite newer data. Since round 86 a poll that times out frees the next poll, while the old read can still answer.
- Ponytail 4: the retry loop in `src/hook/message-log.ts` `placeOf` is cryptic (`fresh = !(own = null)` in the loop header).
- Ponytail 5: `kindTagged` in `inspector-view.ts` deletes `observe` on the row it is given.

## What Changes

- Split pane: a key step reads the host size once, and takes both the step base and the stored ratio from that one measurement.
- Timeline: a router navigation that ends before the app has reported its start, in a hook that has not yet added its page load row, is the page load. Its row is titled "Page loaded at …" with the redirect form, on Aurelia 1 and Aurelia 2. Reload and record follows the same rule.
- Services: each poll read carries a number; an answer from an older read is dropped.
- Message log: `placeOf` reads the child aggregator list at most twice in plain code, at the same or a smaller size.
- Inspector: `kindTagged` returns a copy and leaves its input as it was.

## Capabilities

### Modified Capabilities
- `split-pane`: a key step uses the current size.
- `timeline-recording`: a page load caught live is titled as a page load.
- `services-tab`: a late poll answer is dropped.
- `component-inspector`: computed rows are not changed in place.

## Impact

Code:
- `src/sidebar/components/split-pane.ts`
- `src/hook/timeline.ts`, `src/hook/v1-timeline.ts` (Aurelia 1 path), maybe `src/hook/install.ts`
- `src/panel/tabs/services-tab.ts`
- `src/hook/message-log.ts`
- `src/sidebar/components/inspector-view.ts`
- unit specs; e2e `router-devtools.spec.ts`, `reload-and-record-devtools.spec.ts` and `profiler-devtools.spec.ts` (written, not run, by developers)

Hook bytes: D3 at most +80, ponytail 4 at most 0. hook.js is 259,291 of 260,000 at HEAD.
