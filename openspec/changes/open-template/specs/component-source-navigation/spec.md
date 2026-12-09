## ADDED Requirements

### Requirement: Open the component template
The inspector's More menu and Definition section SHALL offer **Open template in Sources** and **Open template in editor** when the component's template file is found among the page's source-map sources, opening it at line 1 through the same open and message paths as the class; they SHALL be hidden when no template file is found.

#### Scenario: Hidden without a template [unit]
- **WHEN** the template lookup for the selected component finds nothing
- **THEN** neither entry is rendered

#### Scenario: Open template in Sources [e2e]
- **WHEN** the user selects `user-card` on either fixture whose bundle keeps the view as a map source and presses Open template in Sources
- **THEN** Sources opens the `user-card` HTML file

#### Scenario: Open template in editor [e2e]
- **WHEN** the user presses Open template in editor for `user-card`
- **THEN** the editor link is built for the `user-card` HTML file at line 1

### Requirement: Template lookup
The template SHALL be found on Aurelia 1 as the one source whose path ends with the view's `viewUrl`, and on Aurelia 2 as the `.html` sibling of the located class file, else the one source named `<component-name>.html`; no other path SHALL be guessed.

#### Scenario: Aurelia 2 sibling [unit]
- **WHEN** the sources hold `src/components/user-card.ts` and `src/components/user-card.html` and the class was located in the first
- **THEN** the template is `src/components/user-card.html`

#### Scenario: Ambiguous name [unit]
- **WHEN** two sources are named `user-card.html` and no class file was located
- **THEN** no template is found

#### Scenario: Aurelia 1 viewUrl [unit]
- **WHEN** the view's `viewUrl` is `components/user-card.html` and one source ends with it
- **THEN** that source is the template
