## Why

The fifth audit (2026-12-15, `audit-round-50.md`) found two picker gaps in `src/hook/overlay.ts`:

1. (Should fix) The catcher lets the page see mouse events (`overlay.ts:331-337`, `353-366`). The catcher sits in the overlay's shadow root, so its events bubble to `document` and `window`; only `click` gets `preventDefault`, nothing stops propagation, and `pointerdown`, `mousedown`, `pointerup` and `mouseup` are not caught. A dropdown that closes on a document `mousedown` closes when the user picks inside it, and the pick names a component that was just removed. The spec "Picker catcher isolates the page" is violated; its test only checks the button's own click handler.
6. (Nice to have) The picker wheel only scrolls the window (`overlay.ts:340-343`): a scrollable panel or list under the pointer cannot be scrolled while picking.

Roadmap feature id: `picker-isolation` (roadmap "Next: round 50", item 2). Dependencies: none.

## What Changes

- The catcher listens for `pointerdown`, `mousedown`, `pointerup`, `mouseup` and `click` and stops propagation in each; `click` keeps its `preventDefault` and pick logic.
- The wheel over the catcher scrolls the first scrollable ancestor of the element under the pointer (found with the same `elementsFromPoint` as the move), else the window.
- The spec line "The wheel over the catcher SHALL scroll the window" is replaced.

No new permission, dependency or manifest change. The pre-hook is not touched.

Aurelia 1: works the same; the picker is version-independent (only `nearest` differs) and the e2e covers both fixtures where the fixture allows.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-overlay`: the catcher stops pointer, mouse and click propagation; the wheel scrolls the element under the pointer.

## Impact

- `src/hook/overlay.ts` (`startPicker`, `onWheel`, one stop handler).
- Tests: `tests/hook-overlay.spec.ts`; `e2e/tests/overlay.spec.ts` (a document `mousedown` listener that must not run).
- Docs: the guide's picker paragraph if it says the wheel scrolls the page.
