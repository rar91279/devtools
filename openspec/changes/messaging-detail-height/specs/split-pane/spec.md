## ADDED Requirements

### Requirement: Least height when stacked
When the panes are stacked, the least height of a pane SHALL be its least size but at most 96 px, and the stacked start size when that is smaller. Side by side nothing changes. A stored size SHALL be kept and only limited while it does not fit.

#### Scenario: Low and narrow [unit]
- **WHEN** a split with a least start of 220 px is 299 px wide and 246 px high
- **THEN** the start pane is 98 px high, and with End at most 150 px

#### Scenario: Home when stacked [unit]
- **WHEN** the separator has the focus and Home is pressed
- **THEN** the start pane is 96 px high

#### Scenario: Side by side [unit]
- **WHEN** the split is 1,000 px wide
- **THEN** Home gives the least start width as before

#### Scenario: Small panes [unit]
- **WHEN** the split of the Services lists has least sizes of 60 and 80 px
- **THEN** they stay 60 and 80 px

#### Scenario: Messaging in Chrome [e2e]
- **WHEN** a message is selected in a panel of 299 px width and 400 px height
- **THEN** the detail is at least 96 px high
