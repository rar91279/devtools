## ADDED Requirements

### Requirement: Saved page is where recording started
For a recorded profile, the saved `page` (`url`, `aureliaVersion`) SHALL be the page where recording started, read when recording starts (also for Reload and profile). It SHALL be set before the profile is shown, also when Stop finds nothing recording. A loaded or compared file keeps its own page.

#### Scenario: Save right after Stop [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** the user stops and saves before any later page URL read has answered
- **THEN** the file is named `aurelia-profile-localhost-<yyyy-mm-dd-hhmm>.json` and its `page.url` is `http://localhost:4173/users/1`

#### Scenario: Navigation during recording [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** the page navigates to `/users/2` during recording and the user stops and saves
- **THEN** the saved `page.url` is `http://localhost:4173/users/1`

#### Scenario: Stop with nothing recorded [unit]
- **GIVEN** recording started on `http://localhost:4173/users/1`
- **WHEN** Stop answers `not recording` and the user saves the empty profile
- **THEN** the saved `page.url` is `http://localhost:4173/users/1`
