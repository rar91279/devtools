## MODIFIED Requirements

### Requirement: Watch state in words
A row with Watch or Break on SHALL show a text badge "logs changes", "pauses on change" or "logs changes, pauses on change", which is also its `aria-describedby` text. After a change whose line is known, "logs changes" SHALL become the link "set from <file>:<line>" with the title "<old> → <new>, <writer>. Also in the Console.", masked like the row. A section with such rows SHALL show "N watched" in its header, ellipsized with the full text in `title` below a 240px container width.

#### Scenario: Active row
- **WHEN** Watch is on for `value`
- **THEN** the row shows "logs changes" and the Bindables header reads "1 watched"

#### Scenario: Count hidden when nothing is active
- **WHEN** Watch and Break are off on every row of a section
- **THEN** the header shows no watched count and no row has a badge

#### Scenario: Very narrow container
- **WHEN** the inspector container is 230px wide with one active watch
- **THEN** the header text is "1 watched" (ellipsized when it does not fit) with `title` "1 watched" and the page has no horizontal scroll

#### Scenario: First change [unit]
- **WHEN** Log changes is on for `count` and `Basket.settle` in `voucher.ts:16` sets it from 3 to 1
- **THEN** the row reads "set from voucher.ts:16" with the title "3 → 1, Basket.settle. Also in the Console."

#### Scenario: No line known [unit]
- **WHEN** the page runs Aurelia 1 and the value changes
- **THEN** the row still reads "logs changes"
