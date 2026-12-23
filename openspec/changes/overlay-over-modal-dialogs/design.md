## Context

HEAD `68446a5e`. `overlay.ts` `ensureHost()` appends `<au-devtools-overlay>` to `document.documentElement`; the picker's catcher is a full-viewport element in its closed shadow root. `updates.ts` `ensureHost()` does the same with `<au-devtools-updates>`. `@aurelia/dialog` 2.0.0-rc.2: `dialog-configuration.ts:60` sets `modal: true` and `dialog-impl-standard.ts:104` calls `showModal()`. The fixture's forms page opens one (`.open-dialog`, `fixture-dialog`). Contracts of architecture.md section 4 are unchanged; no new types.

## Verified by the planner (Chromium, stub page, 2026-12-23)

| Option | Result |
|---|---|
| A. popover on `<html>`, shown before the modal opens | click reaches the app; painted under the dialog |
| B. popover on `<html>`, shown after the modal | painted on top, but inert: `elementsFromPoint` skips it and the click reaches the app |
| C. host moved into the dialog, no popover | the catcher gets the click |
| D. capture listeners on `window` | the click is caught, but a disabled button fires no `click` at all, and a backdrop press on `closedby="any"` still closes the dialog |
| H. host as popover inside the dialog | on top, the catcher gets the click, a backdrop press on `closedby="any"` does not close it (measured with C's placement), and the catcher covers the whole viewport inside a transformed dialog |

Option H is built for picking, option B for highlighting and for Outline updates.

## Verify first

1. Unit, failing first: happy-dom has no `showPopover` and may throw on `:modal`. Stub both; without the stubs every existing overlay test passes unchanged.
2. `elementsFromPoint` with the host inside the dialog still returns the dialog's content behind the host, so `nearest()` finds the dialog's component.
3. The tree observer and the mutation-based reads ignore the host when it moves (no "Tree updated").
4. Inline `all:initial` with `display:block` still wins over the browser's `[popover]` styles (margin, padding, border, background, colour, `overflow`).

### Results (2026-12-23, headless Chromium with the real `overlay.ts` on a stub page, input through the DevTools protocol)

1. As expected; without the stubs all existing overlay tests pass unchanged.
2. Yes: hover and pick name the button inside the dialog, a disabled one too.
3. The tree observer diffs component ids after a mutation, so a moved host emits nothing (read in `tree.ts`).
4. Margin, padding and border are 0, the background is transparent, `overflow` is visible, and the box equals the component's rect.

Also checked: two modals in both opening orders, a dialog opened, closed and removed while picking, a backdrop press on `closedby="any"`, a transformed dialog, Escape. No click reached the app and the dialog stayed open. If a dialog opens under a resting pointer and the click comes at once, before the browser reports the pointer again, that click is swallowed but picks nothing; the next one picks.

`querySelectorAll('dialog:modal')` takes about 0.03 ms on a page with 10,000 elements.

## Decisions

**D1 One placement function in `overlay.ts`.** Parent: while picking, the open modal dialog that takes input; otherwise `document.documentElement`. Append only when the parent changes, then `popover = 'manual'`, `hidePopover()`, `showPopover()`, all guarded: a page without popovers keeps today's z-index host. It runs when the picker starts and stops and when the highlighted component changes, not on scroll repositioning.

**D2 Which dialog.** `document.querySelectorAll('dialog:modal')`, not `:modal` alone, which also matches a fullscreen element. With more than one, the document order is not the opening order: place the host in each and keep the one where `document.elementFromPoint` returns the host (the others are inert).

**D3 A dialog that opens or closes while picking.** The catcher then gets no events. Capture `pointermove` and `pointerover` listeners on `window` (`pointerover` also fires when a dialog opens under a resting pointer), on only while picking, place the host again when the event's target is not the host. If the app removed the dialog and the host with it, the same path puts the same host and catcher back; `ensureHost` must not create a second host while a catcher exists.

**D4 Escape.** The existing capture `keydown` on `window` with `preventDefault()` keeps the dialog open (verified). No `cancel` listener.

**D5 Outline updates.** Popover on `<html>`, shown again in `draw` only when a modal dialog is open that was not open at the last draw. Measure the check; it runs once per frame while the outline is on. It never moves into the dialog, because it needs no input.

**D6 Page stays untouched.** Nothing on the dialog element changes; the host is a child of it only while picking. The host keeps `aria-hidden` and takes no focus.

## Limits

A modal dialog inside a shadow root is not found by `querySelectorAll`; there the highlight is painted on top but the picker stays as today. Record it in the guide only if the Verify step shows it with `@aurelia/dialog`.

## Risks

- `dialog > :last-child` styles of the app could match while picking. Accepted: only while picking.
