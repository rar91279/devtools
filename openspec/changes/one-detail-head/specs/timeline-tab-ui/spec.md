## MODIFIED Requirements

### Requirement: Event detail header
The event detail SHALL start with the shared head (see `devtools-panel` "One detail head"): the selected row's full title, wrapping, with the actions beside it, then a muted line "<time> · <type word>", before the Details section, so a title cut in the row can be read in full.

#### Scenario: Event detail header [unit]
- **WHEN** an error row titled "AUR0000: fixture failure with a long message that the Name column cuts" is selected
- **THEN** the detail's head has that full title and the line below it holds its time and "Error"
