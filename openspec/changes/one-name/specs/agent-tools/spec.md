## MODIFIED Requirements

### Requirement: Where a value comes from and leads to
Each property of the area `reactivity` SHALL have `comesFrom` and `leadsTo`, each at most 20 short texts in the words of the Reactivity section with the component id beside them, then "and <n> more".

#### Scenario: Through a getter [unit]
- **WHEN** `total` reads `items`, which `app` binds from `cart`, and an agent reads `reactivity`
- **THEN** `comesFrom` of `total` holds `reads items → app.cart (items.bind="cart")` with the id of `app`
