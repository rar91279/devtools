## MODIFIED Requirements

### Requirement: Search row at narrow width
Below 320 px a search row with text SHALL shorten the count to its number, with the full text in the title, and SHALL leave out Expand all and Clear counts. A switch with an icon SHALL show its words as long as the field keeps 80 px beside them. A button that changes which rows are shown SHALL NOT be hidden at any width. No invisible control SHALL keep space between two visible ones.

#### Scenario: Framework at 280 px [e2e]
- **WHEN** Resources is 280 px wide and the filter has text
- **THEN** "Framework" is visible and the field is at least 80 px wide

#### Scenario: Track updates on [e2e]
- **WHEN** Track updates is on in Components with and without text
- **THEN** every button in the row is visible and the space between two buttons is the same

#### Scenario: Not in use with room [e2e]
- **WHEN** Resources is 420 px wide and the filter has no text
- **THEN** "Not in use" shows its words
