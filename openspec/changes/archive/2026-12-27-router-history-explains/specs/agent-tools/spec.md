## ADDED Requirements

### Requirement: Cancelled navigations in the panel's words
A cancelled navigation in the rows of `aurelia_timeline` SHALL carry the words the Router tab uses for it, and not the router's own text.

#### Scenario: Redirect [unit]
- **WHEN** a guard redirects to `orders` while an agent records on Aurelia 2
- **THEN** the row says "redirected to orders by a guard" and holds no "guardsResult"
