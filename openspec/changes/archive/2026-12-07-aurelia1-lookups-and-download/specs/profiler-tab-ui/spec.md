## ADDED Requirements

### Requirement: Save and Export share one download
The Profiler's "Save" and the Store's "Export" SHALL download through the same panel helper: a Blob URL of type `application/json`, one anchor click with the file name as `download`, and the URL revoked afterwards. Save SHALL NOT show a failure message for the download, because Chrome does not tell the page when it blocks or cancels one; it SHALL announce "Saved <file name>".

#### Scenario: One anchor, URL revoked [unit]
- **GIVEN** fake timers
- **WHEN** the helper downloads `aurelia-profile-localhost-2026-12-06-1412.json`
- **THEN** one anchor with that `download` name is clicked and its Blob URL is revoked once the timer runs

#### Scenario: No failure text [unit]
- **WHEN** Save is pressed with a profile shown
- **THEN** the live region announces "Saved <file name>" and the tab shows no "Chrome did not save the file."
