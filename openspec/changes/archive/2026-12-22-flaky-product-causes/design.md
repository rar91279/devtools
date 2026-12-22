## Context

HEAD `9cb18d86`, `build/hook.js` 259,145 of 260,000. The review's line numbers were checked at HEAD:
- `sidebar-debug-host.ts:156` `orUnavailable` and `:162` `withinTimeout`
- `services-tab.ts:665` `poll`
- `message-log.ts:150-161` (`own` cached, `misses` sticky)
- `sources-app.ts:11-24`, which already re-reads after a pause that happened while the pane was hidden
- `timeline-tab.ts:902` `followWhenQuiet` with `QUIET_MS` 2000
- `agent-tools.ts:312` `configureTimeline`
- `split-pane.ts:78-80` `startSize`: the ratio times the size, rounded and clamped; `splitStyle` writes it as `--split-start`, a fixed px grid track in both orientations

## Verify first

1. Hook install: find how `evalHook` tells "no global" apart from "global without the method". The prehook stub has no methods. Confirm that a call during the install returns null.
2. Services: confirm that `listContainers` and `listRegistrations` are not wrapped in `withinTimeout`, and that one call that never resolves keeps `pollPending` true.
3. Message log: in a unit test, create the container after the first `placeOf` call for its aggregator and before the next publish. Confirm the publish is counted under the unregistered key.
4. Sources pane: read the order of `onShown` (devtools.ts) against the `Debugger.paused` read in `sources-app`. When the pane is shown for the first time while the page is paused, `pausedWhileHidden` is false, because the pane did not exist yet. Confirm that the first read can come before the paused state. If it does not, record that, and change only the test (sources-pane:146 waits for the pause before showing the pane).
5. Agent stop: grep `hook-event-stream` for any event on a recording change. If one exists, reuse it.
6. Split pane: in a unit fixture, give the start pane a rendered size different from `startSize` and press ArrowDown. Confirm the step is larger than 16 px.

## Decisions

**F1 Wait for the install.** In `evalHook`, the eval returns a marker (`'installing'`) when the global exists but the method does not. The host then retries every 100 ms for at most 3 s, then answers as today. No change for a page without Aurelia: there is no global, so the answer is immediate.

**F2 Services poll.** `poll` wraps its read in `withinTimeout`. A timeout clears `pollPending`, and the next poll tries again.
Built: the limit is two poll intervals (4 s), so a slow read still skips a tick instead of overlapping the next one; `withinTimeout` takes the limit as an optional argument.

**F3 Child aggregators.** On a miss, set `own = null` once, and read the list again before adding the aggregator to `misses`. A second miss stays a miss until `treeChanged`. At most +70 bytes.

**F4 Sources pane.** On the visibility event, if the page is paused (asked through the host), read the paused component once.
Built: the pane cannot ask DevTools whether the page is paused, so its first show reads once (`pausedWhileHidden` starts true); a read while not paused shows the last selection, which costs one eval. The e2e pauses through its own CDP connection, so the pause helpers also wait until DevTools has the pause and a selected call frame.

**F5 Recording change event.** `configure` emits `timeline-config` with `{ recording }` when the flag changes. The Timeline tab sets its recording state from it and cancels a pending follow read. At most +80 bytes. The quiet-window follow stays for rows.

**F6 Split pane: no product change.** The start pane is a fixed px track (`var(--split-start)`, written from `startSize`), so once the style binding has flushed its rendered size is `startSize`. The binding flushes on Aurelia's task queue right after the change, before the next key event, and before the first measure no step runs (`setStart` needs a size). So a key step from the measured size equals a step from `startSize`, and a systematic offset there is impossible. The first build (a5f1b5e3) measured the start pane anyway; it changed nothing reachable, cost a forced layout per key, and its unit test mocked a state the browser cannot reach, so it was reverted. The 7 px in profiler:380 comes from what the test measures (the listbox inside the start pane, before the first step), not from the step base. QA, in a visible window: compare `.split-start` height with `aria-valuenow` and `--split-start`, and the listbox height with `.split-start`, before and after each ArrowDown.

## Bytes

At most +150 in total. If the build passes 259,900, first delete dead hook code (`HOOK_SIZES=1` lists the largest modules); otherwise defer F5 to a panel-side poll every `QUIET_MS` while recording.

## Not done

- Sharding and CI changes (see `e2e-flaky-causes`).
