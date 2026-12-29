## Context

`findFunction` looks in the kept scripts, asks `locate` for a file, and when there is none it clears all and looks again, at each click.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

## Verify first

1. Count the reads in a unit test: two clicks, scripts without a source map.
2. What stands for "nothing new": the list of addresses that `scripts()` gives, compared with the one of the last look that led nowhere. A list with one more script allows a look.
3. A script that was changed under the same address by a hot reload: `clear()` on navigation does not run then. Look what tells the panel of it; without a sign, a second look per click only for that page state is not wanted.
4. The class file an agent asks for goes the same way.
5. That one class without a file does not stop the second look for another class: remember by the text that is looked for, or by the list only? Take the smallest that is right.
6. `Two clicks at once` of the spec stays.

## Decisions

- Remembered in memory for the page, cleared in `clear()` from outside. No setting, no word.
- The sentence "Could not find …" stays.

## Risks

- A page that gives the source for a moment and then the served text, under the same list, right in the second look: the second look was then too early. Round 101 saw this only right after a reload; the first look after a navigation is not counted when it ran before the page was loaded.
