## ADDED Requirements

### Requirement: Open in sources wording
Every place that names the action of opening code in DevTools Sources SHALL write it as "in sources", matching "Open in editor" ("Open in sources", "Open template in sources"). The nav-action button label "Sources", phrases that name the Sources panel and Chrome's own "Reveal in Sources panel" SHALL stay.

#### Scenario: Inspector menu [unit]
- **WHEN** the inspector's More menu is rendered for a component with a template file
- **THEN** it has the items "Open in sources" and "Open template in sources" and no text "in Sources"

#### Scenario: No old phrase left [unit]
- **WHEN** a test scans every text file under `src/` and `docs/` except `docs/team/` and `docs/store/release-notes-2.0.0-rc.1.md` for `\b[Oo]pen(ed|s|ing)?\b(?:[^.\n]|\.(?=\S)){0,60}\bin Sources\b`
- **THEN** there is no match

#### Scenario: Shortcut list parity [unit]
- **WHEN** the in-app shortcut list is compared with `shortcuts.adoc`
- **THEN** both read "Open in sources" and the rows are equal

#### Scenario: Panel menu [e2e]
- **WHEN** a component is selected in the panel and its More menu is opened
- **THEN** the menu item reads "Open in sources" and the nav button still reads "Sources"
