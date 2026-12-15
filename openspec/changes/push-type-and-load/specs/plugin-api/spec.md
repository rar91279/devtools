## ADDED Requirements

### Requirement: Plugin rows cut before sanitizing
The hook SHALL cut a section's rows and table rows to the row limit plus one before sanitizing their values, so a plugin that returns many rows costs no more than the limit; content over the limit SHALL still be marked `truncated: true`.

#### Scenario: Ten thousand rows [unit]
- **WHEN** a plugin section returns 10000 valid rows
- **THEN** the sanitizer ran at most 201 times for that section's values, 200 rows are kept and the content has `truncated: true`

#### Scenario: Invalid rows do not use the cap [unit]
- **WHEN** a section returns 50 rows without a string label followed by 200 valid rows
- **THEN** 200 rows are kept and the content is not truncated
