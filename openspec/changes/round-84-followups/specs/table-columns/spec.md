## ADDED Requirements

### Requirement: Header and row cells start at the same width
In the Store log, Messaging messages, Messaging subscribers and Router history lists, a header cell and the row cells of the same column SHALL resolve the same default and saved width on every font, so a drag that starts from the header moves the rows by the drag distance. Aurelia 1 and Aurelia 2.

#### Scenario: Router history Time on another font [e2e]
- **WHEN** the Router history list shows a navigation on the Linux CI runner or locally
- **THEN** the Time header cell and the first row's Time cell have the same width before a drag, and after a 30px drag the row cell is 30px wider (one pixel of rounding allowed)

#### Scenario: Router history Time in the row font [unit]
- **WHEN** the Router history list is styled
- **THEN** its Time header and row cells default to 12ch (8ch in a narrow panel) in the code font, the row cells may shrink below their text, and the header label keeps the UI font
