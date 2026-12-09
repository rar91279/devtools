## ADDED Requirements

### Requirement: Open the component template
The inspector's More menu SHALL offer **Open template in Sources** and **Open template in editor**, and the Definition section a **Template** row naming the file with both actions at its right end, when the component's template file is found among the page's source-map sources. They SHALL open it at line 1 through the same Sources and editor paths as the class, and SHALL be hidden when no template file is found. The lookup SHALL run at most once per selected component, only once More actions opens or the Definition section is open, and never for a custom attribute.

#### Scenario: Hidden without a template [unit]
- **WHEN** the template lookup for the selected component finds nothing
- **THEN** neither entry and no Template row is rendered

#### Scenario: Open template in Sources [e2e]
- **WHEN** the user selects `user-card` on the Aurelia 2 fixture (either build) and presses Open template in Sources
- **THEN** Sources opens the `user-card` template module at line 1

#### Scenario: Open template in editor [e2e]
- **WHEN** the user presses Open template in editor for `user-card` on the Aurelia 2 production build
- **THEN** the editor link is built for `src/components/user-card.html` at line 1

#### Scenario: Aurelia 1 webpack build [e2e]
- **WHEN** the user selects `user-card` on the Aurelia 1 fixture, whose webpack source maps hold no view file
- **THEN** no template entry is shown

### Requirement: Template lookup
The template SHALL be the `.html` source next to the located class file, else the one source named `<component-name>.html`; the Aurelia Vite plugin's build name `<name>.$au.ts` SHALL count as that `.html` file, Sources opening the `.$au.ts` source and the editor the `.html` path. No other path SHALL be guessed.

#### Scenario: Aurelia 2 sibling [unit]
- **WHEN** the sources hold `src/components/user-card.ts` and `src/components/user-card.html` and the class was located in the first
- **THEN** the template is `src/components/user-card.html`

#### Scenario: Vite build name [unit]
- **WHEN** the sources hold `src/components/user-card.$au.ts` next to the located `src/components/user-card.ts`
- **THEN** Sources gets the `user-card.$au.ts` URL and the editor `src/components/user-card.html`

#### Scenario: Ambiguous name [unit]
- **WHEN** two sources are named `user-card.html` and no class file was located
- **THEN** no template is found
