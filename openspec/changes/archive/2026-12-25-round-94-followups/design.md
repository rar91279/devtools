## Context
All points are true at HEAD `ade3a7dd` (read in code, not run): `chips` in `problems-tab.ts` and `timeline-tab.ts` write "Errors 2"; `profile-file.ts`, `startup-measure.ts` and `profiler-tab.ts` each build `{ format: 'aurelia-devtools-profile', version: 1, ... }`; `i18n-tab.css` shows `.i18n-untranslated-in` only below 520 px, while the column menu always lists it.

## Verify first
- Startup: which events mark a tree as changed. A component that finishes activating adds no controller, so `tree-changed` alone may not come. The activation pushes (`onActivations`) must mark it too, or the measurement never ends.
- i18n: whether the menu can follow a container query, or needs the width from the tab.

## Decisions
- Chips: `label (n)`, no parentheses without a count. The accessible name reads "Errors 2", brackets silent, as section titles do. The Profiler's chips have no counts.
- Startup reads: `look()` asks the page only when something changed since the last read. The two timers built on repeated reads ("attached twice in a row", "settled for 1.8 s") count on from the last answer, so the end of a measurement does not move. The first read after the reload always runs. Built differently in one point: "attached twice in a row" does ask twice, because the page reports a long activation only 0.5 to 1 s after its start, so one read and silence would end a measurement too early. Reads also go on where no push can come: hidden panel, or an activation the page did not see start or has not reported yet.
- After Stop the progress line stays, its Stop button `aria-disabled`, until `stopProfiling()` and the page address are there. Then the result or the message takes its place, so nothing jumps.
- One colour: `--startup-color` no longer depends on the row type. Own time, inner time and waiting stay apart by strength and hatching, and each row's title says them in words. The word "async" and the names stay.
- i18n: the entry is left out of the menu while the column cannot show, instead of a second meaning for wide panels. The judge kept the column itself as it is (ruling 15).
- The saved profile helper goes into `profile-file.ts`; `saveProfileFile` uses it too.

## Not here
The Overview picture of the docs is QA's, with the other pictures. `timeline.adoc` is the user's own unfinished edit; its text on chip counts stays true.

## Noise review
No new text. Brackets replace a bare number.
