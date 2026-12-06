## ADDED Requirements

### Requirement: File choice buttons
When an Open in editor result has choices, the inspector's navigation notice SHALL show one button per file for the first 5 (text = path, `aria-label` "Open <path> in editor") and, for more, "and <n> more. Turn on source maps so the exact file can be found.". Activating a button SHALL open that file and show its outcome.

#### Scenario: Seven matches [unit]
- **WHEN** the result has 7 choices
- **THEN** 5 buttons show, followed by "and 2 more. Turn on source maps so the exact file can be found."

### Requirement: Select parent after a gone component
When Reveal in Elements or Scroll into view fails because the component is gone, the notice SHALL read "This component is no longer on the page." with a "Select parent" button. In the panel it SHALL select the nearest ancestor still in the tree; in the Elements pane it SHALL reveal the nearest ancestor host still on the page in Elements. With no such ancestor it SHALL say "Its parent is no longer on the page either. Select a component on the page.".

#### Scenario: Pane reveals the parent [e2e]
- **WHEN** in the Elements pane the user selects the `toggled-panel` host, clicks the fixture's Toggle Panel, activates Reveal in Elements and then "Select parent"
- **THEN** Elements selects the host of the nearest ancestor component that is still on the page

#### Scenario: No parent [unit]
- **WHEN** `selectParent` reports that no parent was found
- **THEN** the notice says "Its parent is no longer on the page either. Select a component on the page."
