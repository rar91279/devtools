## ADDED Requirements

### Requirement: Profiler counts in the status bar
The status bar SHALL show "N activities" for the shown profile and the match item while the component filter has text.

#### Scenario: Profile shown [unit]
- **WHEN** a profile with 3 activities is shown
- **THEN** the status bar reads "3 activities"

## MODIFIED Requirements

### Requirement: Profiler toolbar
The Profiler toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", Ctrl+E), "Reload and profile" (Ctrl+Shift+E), "Clear" (Ctrl+L, disabled without a profile or while recording), then with a profile the "Filter components" field and "Save", then "Load", "Compare…" with a profile, and "Close profile" while a file is open. "Waterfall" and "Ranked" show only with a profile. While recording a polite live region reads "Recording… <s> s, <n> activities".

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and profile, Clear, Load; Clear is disabled and there is no "Save", "Waterfall", "Ranked" or filter

#### Scenario: Reload shortcut [unit]
- **WHEN** the user presses Ctrl+Shift+E in the Profiler tab
- **THEN** Reload and profile runs

### Requirement: Legend and zoom above the waterfall
Above the waterfall one bar SHALL hold the `toolbar` "Row types" (`layer-chip` buttons with `aria-pressed`, a colour swatch and the type word, on by default, no check glyph, only for types the profile has, not rendered below 2 types; plus a non-interactive "Waiting" key) and the buttons "Zoom in", "Zoom out" and "Fit". Turning a type off SHALL hide those rows and show their children under the nearest shown ancestor.

#### Scenario: Order [unit]
- **WHEN** a profile with component and request rows is shown in the Waterfall view
- **THEN** in DOM order the "Row types" toolbar and "Zoom in" come before the tree "Waterfall"

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

#### Scenario: One type [unit]
- **WHEN** the profile has only component rows
- **THEN** no "Row types" toolbar is rendered and "Zoom in" is

### Requirement: Filter components
While a profile is shown, a field "Filter components" in the main toolbar SHALL follow `devtools-panel` "One filter field" and narrow both views: Ranked to names containing its text (case-insensitive) in both modes, Waterfall to rows whose name matches and their ancestors. With no match the view SHALL say "No component matches "<text>"."

#### Scenario: Filter [unit]
- **WHEN** the activity has `app`, `user-list` and `user-card`, Ranked is shown and the user types `USER`
- **THEN** `user-list` and `user-card` are listed

#### Scenario: Filter Waterfall [unit]
- **WHEN** the same filter is applied in Waterfall
- **THEN** the `user-card` rows and their ancestors are shown and no `counter` row is

#### Scenario: No match [unit]
- **WHEN** the user types `zzz`
- **THEN** the view says "No component matches "zzz"."
