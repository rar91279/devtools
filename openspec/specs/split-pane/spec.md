# split-pane Specification

## Purpose

Provides the resizable two-pane layout (start pane | end pane) used by every panel tab, with an accessible separator and automatic stacking at narrow widths.

## Requirements

### Requirement: Accessible separator
The split layout SHALL place a focusable `role=separator` between its two panes with `aria-orientation`, `aria-valuenow` equal to the start pane size in integer percent, `aria-valuemin`, `aria-valuemax`, `aria-controls` pointing at the start pane, and an `aria-label`.

#### Scenario: Separator attributes on the Components tab
- **WHEN** the Components tab is shown at 1280px viewport width
- **THEN** `getByRole('separator')` has `tabindex="0"`, `aria-orientation="vertical"`, `aria-label="Resize component tree"` and an integer `aria-valuenow` between `aria-valuemin` and `aria-valuemax`

### Requirement: Keyboard resizing
The separator SHALL resize the start pane by 16px per arrow key press along its axis and by 64px with Shift held, SHALL move to min/max on Home/End, and SHALL clamp to the start and end minimum sizes.

#### Scenario: Arrow keys resize by 16px
- **WHEN** the separator is focused in vertical orientation and the user presses ArrowRight twice
- **THEN** the start pane is 32px wider (within 1px) and `aria-valuenow` increased
- **AND** ArrowLeft makes it 16px narrower again

#### Scenario: Shift and Home/End
- **WHEN** the user presses Shift+ArrowRight
- **THEN** the start pane grows by 64px unless clamped
- **AND** Home sets it to the start minimum (200px) and End to the width that leaves the end minimum (240px)

### Requirement: Reset to default
Pressing Enter on the separator or double-clicking it SHALL restore the default size: the default ratio side by side (0.35 unless the user of the split sets another), and stacked either the split's stacked start size in px when its user sets one, or the ratio 0.40. A split with a stacked start size SHALL also start at it while no stacked size is stored, and follow its changes. Its user MAY cap that size at a share of the height.

#### Scenario: Enter resets
- **WHEN** the user resizes the split with the keyboard and then presses Enter on the separator
- **THEN** `aria-valuenow` equals 35 in side-by-side layout

#### Scenario: Stacked start size [unit]
- **WHEN** a split with a stacked start size of 60px is stacked in a 600px-high container, with no stored stacked size
- **THEN** `--split-start` is 60px and `aria-valuenow` is 10; after ArrowDown it is 76px and the size is stored; after Enter it is 60px again

#### Scenario: Capped start size [unit]
- **WHEN** the start size grows from 44px to 900px in a 600px-high container with a cap of 0.35 and no stored size
- **THEN** the start pane goes from 44px to 210px

### Requirement: Pointer resizing
Dragging the separator with a pointer SHALL resize the panes with pointer capture, clamped like keyboard resizing, and SHALL update `aria-valuenow` during the drag.

#### Scenario: Drag resizes
- **WHEN** the user drags the separator 100px to the right
- **THEN** the start pane is about 100px wider and `aria-valuenow` reflects the new percent

### Requirement: Size persistence per orientation
The split SHALL persist its ratio per storage key and per orientation, so resizing in stacked layout does not change the side-by-side size.

#### Scenario: Sizes restored after reload
- **WHEN** the user resizes the Components split and reloads `panel.html`
- **THEN** `aria-valuenow` matches the value before the reload

#### Scenario: Orientations are independent
- **WHEN** the user resizes in stacked layout and widens the viewport back to side by side
- **THEN** the side-by-side `aria-valuenow` is unchanged from before

### Requirement: Container-query stacking
The split SHALL lay out its panes side by side when its own container is at least 720px wide and stacked vertically below that, using a CSS container query rather than a viewport media query; the separator orientation and arrow axis SHALL follow the layout.

#### Scenario: Stacks below 720px
- **WHEN** the viewport is resized from 1280px to 640px wide
- **THEN** the end pane's top edge is below the start pane's bottom edge (bounding boxes)
- **AND** the separator has `aria-orientation="horizontal"` and responds to ArrowDown/ArrowUp

#### Scenario: Side by side at 720px and above
- **WHEN** the viewport is resized back to 1024px wide
- **THEN** the end pane's left edge is to the right of the start pane's right edge and `aria-orientation="vertical"`

#### Scenario: No viewport media query drives layout
- **WHEN** the panel stylesheet is inspected in a unit test
- **THEN** the 720px and 400px breakpoints appear only inside `@container` rules

### Requirement: Start size before the first measure
Before the split knows its size, its start pane SHALL use the stacked start size when the split's user sets one, else the split's minimum start size, so the first measured layout does not change the start pane's size when the split is stacked.

#### Scenario: Stacked start before measure [unit]
- **WHEN** a split with a minimum start of 160px and a stacked start of 60px has not been measured yet
- **THEN** `--split-start` is 60px

### Requirement: Key step from the current size
A key step on the separator SHALL measure the split once and take both the start it steps from and the ratio it stores from that one measurement, so every step moves the start by exactly 16 px (64 px with Shift), the first one included, even when the last resize report is out of date.

#### Scenario: Stale resize report [unit]
- **GIVEN** a stacked split whose last resize report says 559 px while the host box is 603 px, with the start at 60 px
- **WHEN** the user presses ArrowDown once
- **THEN** the start is 76 px (within 1 px), and `aria-valuenow` is the percent of 603 px

#### Scenario: Visible window [e2e]
- **WHEN** the Profiler at 360 px wide is run in a visible Chrome window and the separator gets three ArrowDown presses
- **THEN** the list grows by 48 px (within 1 px)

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
