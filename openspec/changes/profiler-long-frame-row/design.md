## Context
Checked at HEAD: `longFrameItems` stands under the details of whatever row is selected. The time axis of an activity is its own start and end, so a frame that outlasts it does not fit. `longestActivity` compares only the activities' own times. An activity holds up to five frames.

## Verify first
- What the axis, zoom, Fit, the keyboard order, the filter, the legend and the row cap do with a row that is no span. Two frames in one activity, and one frame that overlaps two activities.
- A saved profile with frames, and one without.

Answers, from the code and the unit tests (no browser was run):
- A frame row is a `FrameSpan` with a negative id, so selection, focus, keys, zoom and Fit treat it as any other row. The axis takes the earliest start and the latest end of the activity, its spans and its frames; without frames it is the old one.
- The filter tests the row's name and counts it as a match. The legend is built from the spans, so it has no entry and hides no frame. Frame rows count in the 1,000 drawn rows; they are at most five and come first.
- Two frames are two rows. A frame that overlaps two activities is drawn in both; after Stop the one that took longer itself is selected.
- Saved profiles already hold the frames, longest first; one without frames shows the rows and the selection of before.

## Decisions
- One row per long frame, before the spans, longest frame first. The axis widens to hold the frames.
- Name `Long frame · click → slowClick()` with `303 ms`; only `Long frame` without a sure name. Sure means what "One longest script format" allows; "click on button …", Chrome's own names and a function of the page such as `busyScript` are no handler, so they stand only in the details.
- Details: `Longest script: click → slowClick() (301 ms)` with Sources and Editor; blocking time and file in the title as today.
- The heading of the details is "Long frame", the handler and the time stand in the muted line beside it, as for a hook row.
- After Stop, and whenever an activity is selected, the same row rule applies. After Stop the activity whose own time or longest frame is longest is selected, and in it the long frame when that is the longest row; else the row selected today.
- The row is panel only. It gets no legend chip, and the filter finds it by its name. Ranked stays as it is: a frame is no component.
- The Long frames group goes, also for an activity shown in Ranked; its answer is one switch away, and the activity row still says "302 ms frame".

## Noise review
One block less under every row; one row more only when a frame was long.

## Results
hook.js 257,924, hook-plugins.js 17,807, hook-agents.js 29,969 and prehook.js 3,714: all unchanged.
