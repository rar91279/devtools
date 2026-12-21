## Context

Read on HEAD `bb7b71d3`. Bytes (built): `build/hook.js` 254,206, `hook-plugins.js` 16,707, pre-hook 3,714. Panel-side only.

At HEAD (all open):
- `src/shared/profile.ts:69-71` `rowName` returns `${span.label}()` for `hook` and `router-hook`; hook spans carry `name` (`hook/profiler.ts:259` `enter(kind, key, undefined, name)`).
- `profiler-tab.ts:235` `activityItems` gives text and ms only; `Activity.frames` (`LongFrame[]`) is in the profile.
- `profiler-tab.ts:270` frame line "frame N ms (blocking N ms) · longest script X N ms"; `:846` interaction line "Longest script: X in file (N ms)": two formats. `eventLabel` (hook) gives the Aurelia trigger text of an `event` activity.
- `profiler-waterfall.html:15-16` Zoom out and Fit always present, `disabled` at zoom 1.
- `profile-compare.ts:25` `component: span.name ?? '–'`.

## Verify first

1. Unit: `rowName` of a `hook` span with name `user-detail` and label `loading` returns "user-detail loading()"; fails at HEAD.
2. Check how the Waterfall shows a hook row under its activation row; if the name prefix makes the Waterfall row longer than its column at 320 px, the name still leads (the hook name is what gets cut, with the full text in the title).
3. Check which `script.name` values Chrome gives for element handlers in the fixtures' slow click (`BUTTON.onclick` or `HTMLButtonElement.onclick`): the match is on `.on<event>` at the end of the name.
4. Grep `e2e/` and `e2e/docs/` for "loading()", "longest script", "frame " and the Compare "–" before changing them.

## Decisions

**D1 Whose hook.** `${span.name} ${span.label}()` when `name` is set, else `${span.label}()`. The detail head (round 81: "user-detail" title, muted "loading() · …") keeps its own split.

**D2 Longest frame on the row.** `longest = max(frames.duration)`; shown only when `longest > duration(activity)`. The text "302 ms frame" uses the existing warn colour token; no new badge style.

**D3 One script format.** A helper `scriptText(script, activity)` returns the trigger text when `script.name` ends in `.on<event>` and the activity's trigger kind is `event`, else `script.name`; both places print "Longest script: <text> (<ms>)". File name and blocking go into the title.

**D4 Narrow zoom.** In the waterfall's narrow container query, `button:disabled` inside `.wf-zoom` is hidden (`display: none`); Zoom in stays. CSS only.

**D5 Blank component.** `component: span.name ?? ''`.

## Not done

- Moving Zoom out and Fit away at all widths: layout jumps when zooming in at full width (ASK USER 3).
- Ranked "–" for zero own, waiting or requests: number columns keep "–" (`devtools-panel` "Panel words").
