## MODIFIED Requirements

### Requirement: Owner links in the pane and without an owner
In the Elements pane an owner link, a declaring-component link, a child link, a Data flow hop and a slot frame link SHALL show that component in the pane it is in (Elements or Sources), labelled "Select <name>". Ancestors without `ownerId` and the current container SHALL stay plain text. A component that is gone SHALL announce "This component is no longer on the page. Select it again.".

#### Scenario: Owner link from the pane [unit]
- **WHEN** the inspector renders in the Elements pane and the user activates an owner link
- **THEN** `selectComponentByKey` is called with that owner's id and no open-panel message is sent

#### Scenario: Labels per surface [unit]
- **WHEN** the declared-in link renders in the Elements pane and in the panel
- **THEN** its `aria-label` is "Select app" in the pane and "Select app in Components" in the panel

#### Scenario: Unknown owner stays text [unit]
- **WHEN** an ancestor has `ownerName` but no `ownerId`
- **THEN** it renders as text and no button names it

#### Scenario: Owner link in Chrome [e2e]
- **WHEN** the user selects `user-card` in Elements and activates, on the v2 fixture, its container owner link "Select app" and, on the v1 fixture (whose containers name no owner), its Scope chain link "Select app view-model" in the pane
- **THEN** the pane's header names `app`, with Follow Elements selection on and off
