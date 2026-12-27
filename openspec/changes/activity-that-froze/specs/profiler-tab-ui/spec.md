## ADDED Requirements

### Requirement: Stop selects what blocked the page
After Stop the Profiler SHALL select the activity with the longest working time, and in it the longest row. Waiting SHALL decide only between equal ones. An activity SHALL end where its last row ends, in the list, the Waterfall, Compare and the answer to an agent. The detail and the title of a row that had not finished SHALL say "still waiting at Stop".

#### Scenario: Click before timer [unit]
- **WHEN** a timer activity works 2 ms and waits 987 ms, and a click works 301 ms
- **THEN** the click is selected with its longest row

#### Scenario: One time for one activity [unit]
- **WHEN** the last row of an activity ends 1,601 ms after its start
- **THEN** list and rows both show 1,601 ms

#### Scenario: Unfinished row [unit]
- **WHEN** a promise of `slow-panel` is pending at Stop
- **THEN** the detail and the title of its row say "still waiting at Stop"

#### Scenario: Stop in Chrome [e2e]
- **WHEN** a waiting activity and a blocking click are recorded on both fixtures
- **THEN** the click is selected after Stop
