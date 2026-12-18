## ADDED Requirements

### Requirement: Waterfall row duration
Each waterfall row SHALL end its name cell with the span's duration as muted text ("12.3 ms"); the name SHALL ellipsize before it.

#### Scenario: Row text [unit]
- **WHEN** a 12.3 ms `user-detail` activate row is rendered
- **THEN** its name cell ends with "12.3 ms" in a muted span

### Requirement: Compile and render rows name the component
Compile and render rows SHALL read "<component> template compiled" and "<component> rendered" wherever the row name shows (waterfall, detail line, ranked list) when the span has a component name.

#### Scenario: Render row [unit]
- **WHEN** a render span of `user-card` is named
- **THEN** it reads "user-card rendered"

### Requirement: Activity list in a split pane
The Activities list and the waterfall SHALL sit in the shared split pane (stored as `profiler-activities`), stacking below the narrow breakpoint as today.

#### Scenario: Resize [unit]
- **WHEN** the Profiler renders a profile
- **THEN** the Activities list and the waterfall are the two panes of a `split-pane` with storage key `profiler-activities`

### Requirement: Profiler wording and colours
Detail lines SHALL use the UI font; interaction rows SHALL read "<type> on <target>" followed only by the muted duration, as waterfall rows do (the accessible name keeps "<type> on <target>, <ms> ms"); the router-hook colour SHALL be its own hue (orange) apart from the navigation teal in light and dark, each at least 4.5:1 against the background. Two mid-tone hues cannot also reach 3:1 against each other, so the legend words and hue tell them apart.

#### Scenario: Interaction label [unit]
- **WHEN** a click interaction on `button "Slow click"` is listed
- **THEN** its row name reads `click on button "Slow click"`, then the muted "312 ms"

### Requirement: One match pass per filter
The status bar match count and the Waterfall rows SHALL share one `spansMatching` pass per spans array and filter text.

#### Scenario: Shared pass [unit]
- **WHEN** `spansMatching` is called twice with the same spans array and filter
- **THEN** the second call returns the first result without walking the spans again

## MODIFIED Requirements

### Requirement: Differences table
In comparison mode a table "Differences" with the columns "Component", "Step", "Before", "After", "Change" SHALL replace the waterfall: one row per component, row kind and label with summed durations, "–" for a missing side, changes as "+12.3 ms", "−4.0 ms" or "0 ms", largest absolute change first, at most 200 rows then "and <n> more". Rows with a 0 ms change SHALL fold into one muted last row "<n> unchanged"; Step SHALL not repeat the component name; there SHALL be no "Slow interactions" row.

#### Scenario: Rows [unit]
- **GIVEN** `user-detail` `loading` took 10 ms before and 22.3 ms after, and `user-card` `attached` exists only before with 4 ms
- **THEN** the first row is `user-detail`, `loading`, "10.0 ms", "22.3 ms", "+12.3 ms" and the `user-card` row shows "4.0 ms", "–", "−4.0 ms"

#### Scenario: Cap [unit]
- **WHEN** 212 keys differ
- **THEN** 200 rows are shown and "and 12 more"

#### Scenario: In Chrome [e2e]
- **WHEN** the user records a click on User 1, saves, records it again and compares with the saved file
- **THEN** the Differences table has a `user-detail` row with a Before and an After time, or that row folded into "<n> unchanged" when both runs took the same time
