## Context

HEAD `55451711`. `grep -rc waitForTimeout e2e` gives 154 calls; the top files are listed in the proposal.

`sidebar-debug-host.ts:1797` `evalHookAt` retries `INSTALL_WAIT_MS / INSTALL_POLL_MS` times while the page answers `HOOK_INSTALLING` (the prehook global exists, `__au_devtools_installed__` is not set). The prehook runs in all frames (`manifest.json`, `all_frames`), while `devtools.ts:158` installs hook.js only in `activeFrames()`. `highlightComponent` (`:886`) uses the frame of the component key, or the last `highlightFrame`.

## Verify first

1. For each `waitForTimeout` in the four specs, name what the next line reads. If it reads a state, replace the wait with `expect.poll` or a locator wait on that state. If it checks that something does not happen, keep it and say so in a short comment.
2. Highlight frame: trace where component keys with a frame come from. If every such frame is an active frame (it is in `surfaceFrames` reads), there is no 3 s wait in practice: write that here and change nothing. If a key can name a frame that is not active (for example after the frame selector moved), the highlight call waits 3 s per hover. Then the fix is to not wait for an install in frames the devtools page did not install into (a unit test with a stubbed eval that keeps answering `HOOK_INSTALLING`).

## Decisions

- Spec changes only replace waits; they do not change what a test asserts.
- No product change without a shown cause (Verify 2).
- Developers do not run the specs; QA runs the four files headless, `HEADED=1` and `SLOW=4`.

## Verify results

1. Fixed waits, before 154 in `e2e/`, after 129.
   - `sidebar.spec.ts` (16 → 0). Twelve waits came before a Playwright `expect` that already waits (`toBeVisible`, `toHaveText`) or a `click()` that waits for its target; they are gone. The detection-state count is now an `expect.poll`, the tool button count an `expect.poll`, the Bindables toggles wait for `aria-expanded` to flip and flip back, and `openDetected` waits for the `selectedItem` property row.
   - `plugins-devtools.spec.ts` (6 → 2) and `aurelia1-devtools.spec.ts` (6 → 2). The four "the panel turns the rows on" waits in each now poll `hook.pluginRowsOn()`, which turns true when the panel's `pluginTimeline(true)` call has landed (it replaces the poll for the function). Kept with a comment: the two "no row after Stop" checks in the plugins spec, and the Aurelia 1 "Track updates off" loop (nothing may flash; 700 ms lets earlier flashes fade, 100 ms gives a new one time to show).
   - `console-references-devtools.spec.ts` (5 → 4). The Services log wait now focuses the `user` row before the log and waits until the panel has lost focus, which is the forwarded Show Console key landing. Kept with a comment: the four "nothing is logged" checks.
2. Highlight frame: no 3 s wait in practice, no product change. A frame key comes only from tree rows (`components-tab.ts` `inFrame`) of frames the panel reads: its expanded frame rows, at most `MAX_FRAME_ROWS` (8), which go to the devtools page as `reads` together with the top frame and the selection's frame (at most `MAX_SURFACE_FRAMES`, 10, so none is cut), and each is installed by `installIn` before its tree is read. `highlight(null)` goes to the last highlighted frame; a frame that left the active set keeps its hook (`__au_devtools_installed__` stays set), so it answers at once. The one way to reach `HOOK_INSTALLING` is a frame whose document reloaded after it left the active set; then only the fire-and-forget clear of the old overlay waits, the new document has no overlay to clear, and no UI waits on it.
