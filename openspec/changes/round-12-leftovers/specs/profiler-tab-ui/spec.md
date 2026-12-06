## MODIFIED Requirements

### Requirement: Profiler narrow layout
Below 480px tab width the Activities list SHALL stack above the waterfall, the name column SHALL cut with an ellipsis and keep the full name as its title, the legend SHALL wrap, and the lines of the "Selected row" region SHALL wrap instead of being cut. The tab SHALL have no horizontal scroll.

#### Scenario: 360 px [e2e]
- **WHEN** the panel is 360px wide with a profile shown
- **THEN** the Activities list is above the waterfall and `scrollWidth <= clientWidth` on the tab

#### Scenario: Selected row wraps [e2e]
- **WHEN** the panel is 360px wide and a request row is selected
- **THEN** no element in the "Selected row" region has `text-overflow: ellipsis` and the region has `scrollWidth <= clientWidth`

#### Scenario: Click activity [e2e]
- **WHEN** the user records, clicks `+` on Main Counter and stops
- **THEN** an activity "click → increment()" is listed and the waterfall has a row "counter updates (3)" (value text, its doubled title and counter-badge's count)
