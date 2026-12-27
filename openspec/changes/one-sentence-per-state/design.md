## Context
Counted at HEAD: 7 places say "DevTools hook not available", 11 say "Couldn't", 12 have a form of "detached". The hook has "This component is no longer on the page." in the leak check already; with the merged constant of item 0 the change costs few bytes or none.

## Verify first
- `DevTools hook not available` is also a value that code compares. Find the comparisons and use the constant there.
- Whether a text goes to an agent. The agent tools have their own "No component with id …"; that stays.
- The published panel reads errors of the hook as text only.

## Decisions
- The sentence for a component that is gone names no component; the name stands beside it already. The live region says the same.
- The two positions of empty texts become one, the upper left.
- Search rows say what the list holds.
- One commit per sentence, so a red test names its cause.
- What agents do not get is listed in the Results.

## Risks
- Text in e2e specs: search all of `e2e/` for the old words, also in helpers and in the screenshot run.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
