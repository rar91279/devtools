## ADDED Requirements

### Requirement: Profile file contents are checked
Loading SHALL refuse with "This file is not an Aurelia DevTools profile." a file whose activities, spans or other requests have the wrong shape: a non-numeric `start`, `end` or `index`, an unknown trigger kind, a non-string trigger text or URL, `spans` or `children` that are not arrays, or spans nested deeper than 64. It SHALL keep the shown profile. Unknown span kinds SHALL be accepted and shown as "Other".

#### Scenario: Broken activity [unit]
- **WHEN** a saved file is edited so that `profile.activities[0].spans` is `"x"`, or `activities[0].start` is `"0"`, or a span has `children: {}`
- **THEN** `parseProfileFile` returns `{ error: 'This file is not an Aurelia DevTools profile.' }` and the Profiler keeps the earlier profile

#### Scenario: Unknown span kind [unit]
- **WHEN** a saved file has a span with `kind: 'future-kind'`
- **THEN** the file loads and the row is shown with the legend type "Other"
