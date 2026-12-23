## Why

With a modal `<dialog>` open (`showModal()`, the default of `@aurelia/dialog`'s standard renderer) the component picker returns nothing, the click reaches the app's own button, and the highlight box is painted under the dialog. Outline updates has the same host. Reproduced in Chromium on 2026-12-23 (docs/team/market-research-2026-12-23.md, P1). Round 92 item 0a.

## What Changes

- The highlight host and the Outline updates host become manual popovers, so they paint in the top layer, and are shown again when a modal dialog opened after them.
- While picking, the highlight host sits inside the open modal dialog, because everything outside a modal is inert, popovers too. It goes back to `<html>` when the picker stops.
- Escape cancels the picker and leaves the dialog open. No click reaches the app.
- Without a dialog, on a page without `showPopover`, and on Aurelia 1, everything works as before. Aurelia 1 uses the same overlay code, so an app that opens a native modal there gets the fix too.

## Capabilities

### Modified Capabilities
- `component-overlay`: the overlay host rule, plus a new requirement for modal dialogs.
- `component-update-highlighting`: flashes above a modal dialog.

## Impact

`src/hook/overlay.ts`, `src/hook/updates.ts`, `tests/hook-overlay.spec.ts`, the updates unit spec, `e2e/tests/overlay.spec.ts` (forms page dialog). Hook bytes: estimate 500 to 700, bar for this change 900. Depends on nothing. No contract change.
