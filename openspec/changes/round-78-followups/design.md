## Context

Read on HEAD `bd8eff84` (round 78 QA passed). Bytes (built): `build/hook.js` 253,792 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 (limit 3,840 in the project rules, bar 4,096).

- `src/sources/sources-app.ts` `noteTitle`: "Paused in" title ends "Read only: edit values in the Aurelia panel or the Elements pane."; "Last selected" title ends "Read only: edit values there.". The spec's "Read-only Sources pane" requirement wants the first ending on both; its "Titles" scenario wants the code's text.
- `src/hook/install.ts` devtools-closed steps call `() => profiler.drop()` and `() => hooks.configureTimeline({ recording: false })`. The second goes through the agent wrapper (`installAgentTools` replaces `hooks.configureTimeline`), which ends the Timeline claim; the first does not touch `own.on`.
- `src/hook/agent-tools.ts`: `own.stop()` clears `own.on`, and the hooks' `stopProfiling` is `own.stop`, so a panel stop ends the claim. A panel start does not, and `profiler.drop()` does not.
- `src/panel/tabs/timeline-tab.ts` `followRecording()` runs on rows while idle and when the tab is shown again; nothing runs while the tab is shown and recording with no rows.

## Verify first

1. Write the review 1 case as a unit test and see it fail at HEAD: agent `start`, DevTools-closed teardown, panel `startProfiling`, agent `stop` must return the not-own error and leave the recording running.
2. Write the review 2 case as a unit test and see it fail at HEAD: tab active and recording, the hook's `getTimeline` answers `recording: false`, fake timers advance 2 s: `recording` is false and the shell's recording state is cleared.
3. Check that `getTimeline(Number.MAX_SAFE_INTEGER)` returns the config and no rows (it is the read `followRecording` already makes).

## Decisions

**D1 Spec, not code.** The requirement sentence becomes: the note's title SHALL end with a read-only sentence that says where to edit values. The code and the Titles scenario stay. Reason: "edit values there" follows a first sentence that names both places; repeating them makes the tooltip longer for no gain.

**D2 Claim follows any start.** The smallest correct fix ends the claim whenever a Profiler run starts that the agent did not start, and on `drop`. Preferred form: the wrapper that `installAgentTools` returns also wraps `startProfiling` (`own.on = false` before the call; the agent's own `start` sets `own.on = true` after its call), and the devtools-closed step stops through the wrapper (`hooks.stopProfiling` when a recording runs) or a returned `dropClaim`. The developer takes whichever is fewer bytes; at most +60.

**D3 Follow while shown.** While the Timeline tab is active and recording, a single timer re-runs `followRecording()` 2 s after the last row (reset by each row batch, set again after a read that still says recording, so a stop long after the last rows shows too; cleared when the tab hides, recording stops or the tab detaches). One small eval, only while the tab is on screen and recording. No hook change; a hook push would cost hook bytes on every page.

**D4 Comment.** `hideText` gets `// shortcut: masks only key: value and key=value forms; free text like "token abc123" stays, widen if users report leaks`.

## Not done

- Review 3 (issues read copies the Timeline buffer): agent-only, at most 500 rows; not worth hook bytes.
