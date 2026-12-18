## MODIFIED Requirements

### Requirement: Watch state in words
A row with Watch or Break on SHALL show a text badge "logs changes", "pauses on change" or "logs changes, pauses on change", which is also its `aria-describedby` text. A section with such rows SHALL show "N watched" in its header, ellipsized with the full text in `title` below a 240px container width.

#### Scenario: Active row
- **WHEN** Watch is on for `value`
- **THEN** the row shows "logs changes" and the Bindables header reads "1 watched"

#### Scenario: Count hidden when nothing is active
- **WHEN** Watch and Break are off on every row of a section
- **THEN** the header shows no watched count and no row has a badge

#### Scenario: Very narrow container
- **WHEN** the inspector container is 230px wide with one active watch
- **THEN** the header text is "1 watched" (ellipsized when it does not fit) with `title` "1 watched" and the page has no horizontal scroll
