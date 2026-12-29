## ADDED Requirements

### Requirement: Picking ends with the frame's document
When the document of the selected frame is replaced while Pick is on, picking SHALL end as it does when the page reloads.

#### Scenario: Frame reloads while picking [unit]
- **WHEN** the selected frame loads a new document while Pick is on
- **THEN** Pick is not pressed any more and the picker of the page is stopped
