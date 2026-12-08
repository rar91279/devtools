## ADDED Requirements

### Requirement: One changed property re-renders one row
When one property of the shown component changes, the property list SHALL replace only that property's row; the other rows SHALL keep their elements, and editing, expanding and the row menu SHALL keep working.

#### Scenario: Hot property [unit]
- **GIVEN** a list of 50 properties
- **WHEN** one property's value changes
- **THEN** the other 49 row elements are the same elements as before
