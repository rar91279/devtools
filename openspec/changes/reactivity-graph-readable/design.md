## Context
`measureBox` cuts every line to the box width, at most 264 px; the reasons are the first sentences of `observeTitle` (`src/sidebar/format.ts`), up to about 80 characters. `wordOf` sets the word in the middle of the last gap and moves it above the line only when the arrow is straight, so a bent neighbour can cross it.

## Verify first
- Take the longest reasons of both versions, with a name of 30 characters, and see whether two lines hold them.
- Which layouts of the fixtures (`counter`, `flow-chain`, `app`) have words on curves: the pictures `r94-after-graph-*`.

## Decisions
- The reason breaks at a word, at most two lines; only what does not fit two lines is cut with "…", and the box title holds all of it as today. The box grows by one line; the layout already takes the height from the measurement.
- Widths stay in their four steps, so a changing value still moves no box.
- The word gets a small background in the canvas colour and a place on its own curve where no other arrow of the same gap runs. If a free place does not exist, the background keeps it readable.
- Opening time must not get worse: 150 boxes 22 ms, 300 boxes 37 ms in round 94.

## Noise review
No new text. A box with a warning is 16 px higher.
