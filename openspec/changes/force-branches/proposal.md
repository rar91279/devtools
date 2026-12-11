## Why

To see the rejected branch of a `promise`, the other side of an `if` or a different `switch` case, the user today changes app state by hand or edits code. #57 asks for forcing a template controller's branch with a Restore; it was held until a user asked, and the user asked on 2026-12-11 ("#89 Sources pane spike, #57 force branches").

Roadmap feature id: `force-branches` (roadmap "Next: round 33", item 2). Dependencies: after item 1 (`v1-at-scale`; both touch `install.ts` and item 1 rebuilds the v1 fixture) and item 0, whose leak diagnosis says whether a forced, removed controller needs more than the round 32 guard. Closes #57.

## What Changes

- For a selected template controller, the inspector shows one **Force** line: `if` gives **Show** / **Hide**; `switch` gives a case picker listing the case values its template declares; `promise` gives **Pending** / **Resolved** / **Rejected** (resolved with `undefined`, rejected with `Error("Forced by Aurelia DevTools")`). **Restore** sits beside it.
- While forced, the controller's tree row carries a "forced" badge.
- Restore puts the controller back to what its own binding gives now: the binding is re-evaluated, never a stored copy.
- Forced controllers are restored when DevTools closes; nothing persists across a reload; a removed forced controller needs no restore and is not held.
- Aurelia 1: `if` only (Aurelia 1 has no `switch` or `promise` template controller, so those lines are hidden).
- The Elements pane shows the same line (it is the shared inspector).

Not included: forcing `repeat`, `with`, `au-slot` or route views; forcing through the Console; persistence across reloads.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Force a template-controller branch", "Forced promise values and page errors", "Restore a forced branch", "Forced branches end with DevTools".
- `component-tree-ui`: ADDED "Forced badge".

## Impact

New `src/hook/force-branches.ts` (Aurelia 2) and `src/hook/v1-force.ts` (Aurelia 1), wired in `src/hook/install.ts` next to the inspector writers and in its DevTools-closed handler; `src/sidebar/sidebar-debug-host.ts` (`forceBranch`, `restoreBranch`); `src/sidebar/components/inspector-view.ts|html` and a shared style in `src/sidebar/styles/`; the tree badge; `src/shared/types.ts`; new unit tests; `e2e/tests/force-branches-devtools.spec.ts`; `docs/user-guide.md` (Components, "Force a branch"), `docs/antora/modules/ROOT/pages/components.adoc` and a screenshot. No permission, dependency, Settings control or pre-hook byte. Not a recording path.
