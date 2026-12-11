## Why

While paused at a breakpoint, the user wants the selected component beside the code, not in another panel. #89 asks for an Aurelia pane in the Sources panel, spike first: nobody has checked whether `chrome.devtools.inspectedWindow.eval` works while the debugger is paused. The user asked for the spike on 2026-12-11 ("#89 Sources pane spike, #57 force branches").

Roadmap feature id: `sources-pane-spike` (roadmap "Next: round 33", item 3). Dependencies: after item 0; it ships nothing and touches no shared source file. A go makes the pane round 34 item 1; a no-go closes #89 with the reason.

## What Changes

- A spike with tests and throwaway code only. It answers four questions in `design.md` with evidence on both fixtures:
  1. Does `chrome.devtools.panels.sources.createSidebarPane` create a pane next to Scope and Watch?
  2. While paused at a breakpoint in a component method, does `inspectedWindow.eval` run, in which context (global or the paused frame), and can it call `__AURELIA_DEVTOOLS_GLOBAL_HOOK__`?
  3. Do the shell's stream messages (`window.postMessage`, then the content script) arrive while paused, or only after Resume?
  4. Can the pane learn that the debugger paused without `chrome.debugger`?
- Output: go or no-go with the pane's exact behaviour. Go: the M build plan for round 34 item 1 (a third `DevtoolsShell` surface `sources.html` with a compact inspector, wired like `sidebar.html`). No-go: #89 closes with the reason.
- `dist/` stays byte-identical to before the item except docs; the decision goes into `backlog.md` #89.

Not included: shipped UI, a manifest change, `chrome.debugger`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. The spike ships no behaviour; `.openspec.yaml` sets `skip_specs: true`. A go adds the `sources-pane` capability in round 34.

## Impact

A local spike registration next to `src/devtools/devtools.ts:203-206`, behind a test-only build flag or uncommitted, removed before the item's last commit; a spike e2e under `e2e/tests/` that pauses the page through CDP `Debugger.pause` from the test's own connection (test-only); `docs/team/backlog.md` #89; `docs/team/roadmap.md` round 34 item 1 if go. No permission, dependency or pre-hook byte; nothing ships.
