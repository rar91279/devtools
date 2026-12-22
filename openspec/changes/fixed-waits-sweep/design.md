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
