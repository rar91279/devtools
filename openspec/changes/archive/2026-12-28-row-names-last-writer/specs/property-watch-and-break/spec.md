## MODIFIED Requirements

### Requirement: Watch state in words
A row with Watch or Break on SHALL show the badge "logs changes", "pauses on change" or both, also its `aria-describedby` text. While the line of the last change is known, the link "set from <file>:<line>" SHALL replace "logs changes", or follow "pauses on change" alone, with the title "<old> → <new>, <writer>. Also in the Console.", masked by Hide values. A section with such rows SHALL show "N watched" in its header, ellipsized with the full text in `title` below a 240px container width.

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
- **THEN** the row reads "set from voucher.ts:16" with the title "3 → 1, Basket.settle. Also in the Console.", and a click opens that line

#### Scenario: Pause and the last writer [unit]
- **WHEN** the same change comes with Pause on too, and with Pause on alone
- **THEN** the row reads "set from voucher.ts:16, pauses on change" and "pauses on change, set from voucher.ts:16"

#### Scenario: Through a binding [unit]
- **WHEN** the value came through a binding from `App.increment`
- **THEN** the title is "0 → 1, App.increment, through a binding. Also in the Console."

#### Scenario: Hidden value [unit]
- **WHEN** Hide values matches the name of the property or of a parent on its path
- **THEN** the title begins with "[hidden] → [hidden]"

#### Scenario: No line known [unit]
- **WHEN** the page runs Aurelia 1, or the last change is an edit in the panel
- **THEN** the row reads "logs changes"
