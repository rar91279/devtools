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

## As built
- **Break inside a name.** Measured in Chrome (11 px system font, 234 px room): at words alone, "Not observed: changing selectedCustomerName does not update the view." needs a third line for "view.". So a name may also break at a capital, only when the whole reason then fits. A name of 30 characters fits that way. Two reasons stay cut: "Not read by this component's view: …" and the Aurelia 2 "Dirty-checked: …".
- **Words above all arrows.** The words were crossed because each was drawn with its own arrow, below the later ones. They are now drawn after all arrows; their background is the outline in the canvas colour that they already had. A dimmed word changes its colour, not its opacity, so nothing shows through.
- **Place.** Nine places along the arrow, the middle first. In the seven fixture snapshots six words were crossed; three of them, all in `app`, find a free place, the other three cover the arrow. The gap is 56 px wide and a word takes up to 48 px of it, so arrows that fan out steeply leave none. Where four or more boxes are all joined to four or more, words can still touch each other; such `toView` words show only while lit.
- **Cost.** Layout alone, in Bun: 300 boxes on one property 1.8 ms before, 4 ms now; 150 boxes 0.4 and 1.1 ms. Getter chains have no words and cost the same.

## Noise review
No new text. A box with a warning is 16 px higher.
