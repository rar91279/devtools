## ADDED Requirements

### Requirement: Subscriber owner column header
The Subscribers list's third column SHALL show the owner component as `<name>` when the subscription has one, else its subscribe site. Its header and its Columns menu item SHALL read "Owner" when at least one shown subscriber has an owner, and "Subscribed at" when none has. The column id SHALL stay `owner`, so saved widths and hidden state carry over. Aurelia 1 and Aurelia 2.

#### Scenario: No owner known [unit]
- **WHEN** the subscribers of a name load with sites and no owner
- **THEN** the column header and the Columns menu item read "Subscribed at" and the cells show the sites

#### Scenario: Owner known [unit]
- **WHEN** one subscriber has the owner `user-list` and another only a site
- **THEN** the header reads "Owner", the first cell reads `<user-list>` and the second the site
