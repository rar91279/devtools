## MODIFIED Requirements

### Requirement: Legend and zoom above the waterfall
Above the waterfall one bar SHALL hold the `toolbar` "Row types" (`layer-chip` buttons with `aria-pressed` and the type word, on by default, no check glyph, only for types the profile has, not rendered below 2 types; plus the non-interactive keys) and the buttons "Zoom out" and "Zoom in", as icons, and "Fit", in this order, with its word and disabled at full view. Turning a type off SHALL hide those rows and show their children under the nearest shown ancestor.

#### Scenario: Order [unit]
- **WHEN** a profile with component and request rows is shown in the Waterfall view
- **THEN** in DOM order the "Row types" toolbar, "Zoom out", "Zoom in" and "Fit" come before the tree "Waterfall"

#### Scenario: Hide requests [unit]
- **WHEN** the user presses "Requests"
- **THEN** it has `aria-pressed="false"` and no request row is shown

#### Scenario: One type [unit]
- **WHEN** the profile has only component rows
- **THEN** no "Row types" toolbar is rendered and "Zoom in" is

### Requirement: Request timing line and Copy URL
Under the full URL the request detail SHALL show "connect <ms> ms · waiting for server <ms> ms · download <ms> ms", or "The server hides timing details (no Timing-Allow-Origin header)." for hidden timing. A "Copy URL" button SHALL copy the full URL and announce "Copied the URL".

#### Scenario: Hidden timing [unit]
- **WHEN** a request row with `timing: 'hidden'` is selected
- **THEN** the detail shows "The server hides timing details (no Timing-Allow-Origin header)."

### Requirement: Filter components
While a profile is shown, a search row "Filter components" above the rows SHALL follow `devtools-panel` "One filter field" and narrow both views: Ranked to names containing its text (case-insensitive) in both modes, Waterfall to rows whose name matches and their ancestors. With no match the view SHALL say "No components match "<text>"."

#### Scenario: Filter [unit]
- **WHEN** the activity has `app`, `user-list` and `user-card`, Ranked is shown and the user types `USER`
- **THEN** `user-list` and `user-card` are listed

#### Scenario: Filter Waterfall [unit]
- **WHEN** the same filter is applied in Waterfall
- **THEN** the `user-card` rows and their ancestors are shown and no `counter` row is

#### Scenario: No match [unit]
- **WHEN** the user types `zzz`
- **THEN** the view says "No components match "zzz"."
