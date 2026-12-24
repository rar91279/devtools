## MODIFIED Requirements
### Requirement: Profiler toolbar
The Profiler toolbar SHALL have, in this order, Record (`aria-pressed`, "Record" or "Stop", Ctrl+E), "Reload and profile" (Ctrl+Shift+E), "Clear" (Ctrl+L, disabled without a profile or while recording), then with a profile "Save", then "Load", "Compare…" with a profile, and "Close profile" while a file is open. "Waterfall" and "Ranked" show only with a profile. While recording a polite live region reads "Recording… <s> s, <n> activities".

#### Scenario: First visit [unit]
- **WHEN** the Profiler opens without a profile
- **THEN** the toolbar is Record, Reload and profile, Clear, Load; Clear is disabled and there is no "Save", "Waterfall", "Ranked" or filter

#### Scenario: Reload shortcut [unit]
- **WHEN** the user presses Ctrl+Shift+E in the Profiler tab
- **THEN** Reload and profile runs

### Requirement: Filter components
While a profile is shown, a search row "Filter components" above the rows SHALL follow `devtools-panel` "One filter field" and narrow both views: Ranked to names containing its text (case-insensitive) in both modes, Waterfall to rows whose name matches and their ancestors. With no match the view SHALL say "No component matches "<text>"."

#### Scenario: Filter [unit]
- **WHEN** the activity has `app`, `user-list` and `user-card`, Ranked is shown and the user types `USER`
- **THEN** `user-list` and `user-card` are listed

#### Scenario: Filter Waterfall [unit]
- **WHEN** the same filter is applied in Waterfall
- **THEN** the `user-card` rows and their ancestors are shown and no `counter` row is

#### Scenario: No match [unit]
- **WHEN** the user types `zzz`
- **THEN** the view says "No component matches "zzz"."

### Requirement: Profiler counts in the status bar
The status bar SHALL show "N activities" for the shown profile; the component filter's count SHALL stand in its search row.

#### Scenario: Profile shown [unit]
- **WHEN** a profile with 3 activities is shown
- **THEN** the status bar reads "3 activities"

### Requirement: One match pass per filter
The match count and the Waterfall rows SHALL share one `spansMatching` pass per spans array and filter text.

#### Scenario: Shared pass [unit]
- **WHEN** `spansMatching` is called twice with the same spans array and filter
- **THEN** the second call returns the first result without walking the spans again
