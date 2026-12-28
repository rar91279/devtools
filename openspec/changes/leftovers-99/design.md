## Context

The panel cannot tell a frozen value today: `watchReason: "fixed"` is also set for sealed and not enumerable fields, which can be edited. So the hook has to say it. The Columns menu is a grid without the font of the other menus; the search row of the three tabs stands inside what scrolls, or the header does.

Contracts: `architecture.md` section 4. New in `types.ts`: `Property.watchReason` gets `frozen`.

## Verify first

1. Which rows get `watchReason`: nested rows of plain objects and arrays; Map entries do not.
2. What an older panel does with `frozen`: it shows the sentence of `fixed`.
3. Computed heights of both menus, and which rule makes the difference.
4. Which element scrolls in each of the three tabs, and what sticks.
5. The flaky test: the run on GitHub at 49ac0618 is only known from the note in the roadmap. Try with a slowed CPU, 1 worker and `--repeat-each`: only in the QA or the Docker container.

## Decisions

- `frozen` when the field is not writable. `Edit value` and `Delete` go for it, in the menu, by F2, Enter and click; Copy, Log and the sentence stay.
- The header of columns stays in line with the rows: `scrollbar-gutter: stable` there, as Services does.
- In the Store the head leaves the scroller; `updateView` and `scrollIntoView` count from the log then.
- Flaky test, what is known: the test sets the sub-tab from outside and presses at once; two buttons `Framework` exist, one per sub-tab, and only one is shown. The chip has no rule that hides it for width. Guesses to try first: the tab was not the active one yet, or the split had no width. Fix the panel when it is a fault of the panel; else let the test wait for the shown view. Do not only raise a timeout. Write what is proven and what is a guess.

## Risks

- The scroller of the Store carries the virtual log and the kept place: check long logs.
