## ADDED Requirements

### Requirement: Long property names give way last
A property name SHALL keep its full width (up to 60 % of the row) while the row has room; when it does not, the value SHALL shrink first and then the name SHALL ellipsize down to about six characters, so the value and the row buttons stay inside the row. Aurelia 1 and Aurelia 2.

#### Scenario: Long name at 200 px [e2e]
- **WHEN** the Elements pane is 200 px wide and shows `anExtremelyLongBindablePropertyName…`
- **THEN** the name is ellipsized, its value and the copy and More actions buttons are inside the row, and no scroller overflows horizontally

#### Scenario: Short name at 400 px [e2e]
- **WHEN** the pane is 400 px wide and shows a 12-character property name
- **THEN** the name is shown in full
