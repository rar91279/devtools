## MODIFIED Requirements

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
