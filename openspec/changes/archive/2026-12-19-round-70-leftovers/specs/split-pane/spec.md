## ADDED Requirements

### Requirement: Start size before the first measure
Before the split knows its size, its start pane SHALL use the stacked start size when the split's user sets one, else the split's minimum start size, so the first measured layout does not change the start pane's size when the split is stacked.

#### Scenario: Stacked start before measure [unit]
- **WHEN** a split with a minimum start of 160px and a stacked start of 60px has not been measured yet
- **THEN** `--split-start` is 60px
