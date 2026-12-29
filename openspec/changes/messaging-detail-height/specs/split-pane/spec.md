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

### Requirement: Opening height of nested panes
A split MAY ask for a least height its start pane opens with when stacked. While no stacked size is stored, the start pane SHALL open with the larger of that height and 40 % of the split, limited so that the end pane keeps its least height. Keys and dragging MAY still make it lower. The split of Services SHALL ask for 240 px, because its start pane holds the container tree and the service list.

#### Scenario: Room for the service list [unit]
- **WHEN** the stacked split of Services is 246 px high and no size is stored
- **THEN** its start pane is 150 px high and the service list pane at least 60 px

#### Scenario: Higher panel [unit]
- **WHEN** a split that asks for 240 px is 346 px or 800 px high
- **THEN** its start pane opens with 240 px or 320 px, and Home still gives 96 px

#### Scenario: Services in Chrome [e2e]
- **WHEN** Services is shown at 299 x 400 px and at 299 x 500 px
- **THEN** the service list has room for at least one row, before anything is selected and at End
