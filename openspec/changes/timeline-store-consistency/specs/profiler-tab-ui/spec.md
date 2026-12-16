## ADDED Requirements

### Requirement: One duration per row
The Profiler list and the Selected row SHALL show the same text for the same duration of the same row; a different quantity in the Selected row SHALL carry its own label.

#### Scenario: Same row [unit]
- **WHEN** a row of 2.15 ms is selected
- **THEN** the list cell and the Selected row duration show the same text
