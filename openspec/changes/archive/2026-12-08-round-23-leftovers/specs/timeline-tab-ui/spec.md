## ADDED Requirements

### Requirement: Rows lost in the stream are pulled
When a pushed batch reports dropped stream events, or its first new row's sequence number is more than one past the last row the tab has, the Timeline SHALL read the rows after its last row from the hook instead of appending past the gap, with one read in flight and one more read if another gap arrives during it.

#### Scenario: Dropped count [unit]
- **WHEN** a batch reports 3 dropped events while the tab has rows up to seq 10
- **THEN** the tab reads the timeline after seq 10 once and shows every returned row once

#### Scenario: Sequence gap [unit]
- **WHEN** the tab has rows up to seq 10 and a batch brings seq 14 and 15
- **THEN** the tab reads the timeline after seq 10 once instead of appending 14 and 15

#### Scenario: Burst ends complete [e2e]
- **WHEN** about 4000 rows are recorded in a tight click loop
- **THEN** the panel's row count equals the hook's buffered row count once the loop ends

### Requirement: Moved repeats keep the place
When a repeated warning moves to the top from a position above the first row in view, the Timeline SHALL keep the rows in view where they were, shifting only by the rows that are new above the view.

#### Scenario: Repeat from above the view [unit]
- **GIVEN** the list is scrolled down and a warning row sits above the view
- **WHEN** the warning repeats
- **THEN** `scrollTop` does not change and the first row in view is the same row
