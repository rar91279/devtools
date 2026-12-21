## Context

Read on HEAD `d3d6bc93`. `settings-page.html:27-62` Components group, `:63-111` Recording (Track updates `:66-87`, Performance panel, buffer `:99`, Record origins); `:127` "From your dev server."; `panel-app.ts:168-169` palette actions "Settings" and "Keyboard shortcuts"; `components-tab.ts:989-1001` `paletteRows` sets `detail` only to the frame label.

## Verify first

1. Grep `e2e/` and `tests/` for "From your dev server", `/^Settings$/` and `'Keyboard shortcuts'` used as palette labels (the Settings link "Keyboard shortcuts" itself stays), and for the Settings group order.
2. Check that moving Track updates keeps `aria-describedby` ids and the Alt+U focus target unchanged.
3. Check that `paletteRows` walks with the parent available (the stack holds the item; add the parent label to the stack tuple).

## Decisions

**D1** Track updates, its hint, Outline updates, its hint and the error notice move as one block to the end of the Components fieldset, in both surfaces.

**D2** "Detected from your dev server."

**D3** The buffer `<label>` gets `title="Each kept event uses memory in the page and in DevTools."`.

**D4** Palette labels "Open Settings" and "Show keyboard shortcuts" (the Settings link keeps "Keyboard shortcuts").

**D5** `paletteRows` counts names first; a row whose name appears 2+ times gets `in <parent label> · <i> of <n>` (i in tree order), joined after the frame with " · ". The app root has no parent and keeps no detail.

## Noise check (UX expert)

The buffer hint is a title, not a line; the duplicate detail shows only on duplicates.

## Not done

- No new setting; no change to the Elements pane palette (it has none).
