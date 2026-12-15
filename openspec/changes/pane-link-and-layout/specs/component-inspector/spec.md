## MODIFIED Requirements

### Requirement: Owner links in the pane and without an owner
In the Elements pane an owner link, a declaring-component link, a child link, a Data flow hop and a slot frame link SHALL show that component in the Elements pane itself. Ancestors without `ownerId` and the current container SHALL stay plain text. A component that is gone SHALL announce "This component is no longer on the page. Select it again.".

#### Scenario: Owner link from the pane [unit]
- **WHEN** the inspector renders in the Elements pane and the user activates an owner link
- **THEN** `selectComponentByKey` is called with that owner's id and no open-panel message is sent

#### Scenario: Unknown owner stays text [unit]
- **WHEN** an ancestor has `ownerName` but no `ownerId`
- **THEN** it renders as text and no button names it

#### Scenario: Owner link in Chrome [e2e]
- **WHEN** on the v2 and the v1 fixture the user selects `user-card` in Elements and activates its owner link in the pane
- **THEN** the pane's header names the owner, with Follow Elements selection on and off
