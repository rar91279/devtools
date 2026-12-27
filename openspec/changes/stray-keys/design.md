## Context

`DevtoolsShell.onShortcut` serves all three surfaces. Handlers called with `.trigger` return false, and Aurelia 2.0.0-rc.2 does not turn that into `preventDefault`.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Read `trigger` in the installed runtime: `return false` does not prevent the default.
2. Whether every other handler that returns false prevents the default itself. List them and repair the same fault where it is found.

## Decisions

- The shell asks the surface what it offers; the Sources pane offers neither. `src/shared/shortcuts.ts` says "Panel, Elements pane" for the two keys.
- `preventDefault` only for keys that did something. `stopPropagation` for Esc, as in `detailKeydown`.

## Risks

- The effect was only read in code. A unit test shows `defaultPrevented`, not the scrolling: the QA tries it in a real Chrome.
