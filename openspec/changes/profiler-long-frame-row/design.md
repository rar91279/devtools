## Context
Checked at HEAD: `longFrameItems` stands under the details of whatever row is selected. The time axis of an activity is its own start and end, so a frame that outlasts it does not fit. `longestActivity` compares only the activities' own times. An activity holds up to five frames.

## Verify first
- What the axis, zoom, Fit, the keyboard order, the filter, the legend and the row cap do with a row that is no span. Two frames in one activity, and one frame that overlaps two activities.
- A saved profile with frames, and one without.

## Decisions
- One row per long frame, before the spans, longest frame first. The axis widens to hold the frames.
- Name `Long frame · click → slowClick()` with `303 ms`; only `Long frame` without a sure name. Sure means what "One longest script format" allows; "click on button …" and Chrome's own names are no handler, so they stand only in the details.
- Details: `Longest script: click → slowClick() (301 ms)` with Sources and Editor; blocking time and file in the title as today.
- After Stop the activity whose own time or longest frame is longest is selected, and in it the long frame when that is the longest row; else the row selected today.
- The row is panel only. It gets no legend chip, and the filter finds it by its name. Ranked stays as it is: a frame is no component.
- The Long frames group goes, also for an activity shown in Ranked; its answer is one switch away, and the activity row still says "302 ms frame".

## Noise review
One block less under every row; one row more only when a frame was long.
