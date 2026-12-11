## ADDED Requirements

### Requirement: Plugin row hints
A plugin row with a `hint` SHALL show the hint as the row's hover text in the Plugins tab and in plugin inspector sections. A row without a hint SHALL show no hover text.

#### Scenario: Hinted row [unit]
- **WHEN** a plugin section has the row `{ label: 'Total', value: 3, hint: 'Items in the cart' }`
- **THEN** the row's property carries the title "Items in the cart"
