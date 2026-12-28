## Context

The page sends `picked` with the id of the component. The Editor button of the inspector opens the class of the component.

Contracts: `architecture.md` section 4. New in `types.ts`: `shift` in the payload of `picked`.

## Verify first

1. The pick reaches both the panel and the Elements pane: only the surface that started the picker may open the editor, and only once.
2. Without a project folder the Editor button leads to Settings: the same here.
3. The pull that replaces a lost push (`pullPicked`) must keep the Shift too.

## Decisions

- The same method as the Editor button. A component without a known file is selected and the message of the button shows.
- The page never sees the click, as today.
- Where the strip is too narrow the text wraps or is cut at its end, "Esc" stays readable through Cancel.

## Risks

- Shift+click makes a selection of text or a new window in the page: the catcher prevents it already, check it.
