## MODIFIED Requirements

### Requirement: Reveal in Elements
The inspector header SHALL offer "Reveal in Elements" (`[<>]`, title "Reveal the host element in the Elements panel (Alt+E)", aria-label "Reveal in Elements panel") in the panel and the Sources pane, not in the Elements pane. It SHALL evaluate `inspect(hook.getComponentHost(id))` for every component kind and for a double-clicked panel tree row; a single click on a row SHALL NOT switch to Elements.

#### Scenario: Works for every component kind
- **WHEN** reveal is invoked for a containerless component
- **THEN** the same expression is used (the hook resolves the first rendered element)

#### Scenario: Double click reuses Reveal
- **WHEN** a component row in the panel tree is double-clicked
- **THEN** the row is selected and `debugHost.revealInElements(id)` is called once with that id, with no `highlight(null)`, whatever the follow-selection setting; a single click selects without calling it

### Requirement: Open the component template
The More menu SHALL offer **Open template in editor**, and Definition a **Template** row with its actions at its right end, when the template file is found among the source-map sources; both open it at line 1. **Open template in Sources** (entry and row action) SHALL be offered only when DevTools has the template's original HTML. The lookup SHALL run at most once per selected component, only once More actions or Definition opens, never for a custom attribute.

#### Scenario: Hidden without a template [unit]
- **WHEN** the template lookup for the selected component finds nothing
- **THEN** neither entry and no Template row is rendered

#### Scenario: Compiled module only [unit]
- **WHEN** the page's only resource at the template URL is a JS module (`export const template = …`, `CustomElement.define`)
- **THEN** no Open template in Sources entry or row action is rendered and Open template in editor is

#### Scenario: Open template in Sources [e2e]
- **WHEN** the user selects `user-card` on the Aurelia 2 fixture (either build) and opens More actions
- **THEN** Open template in Sources is offered only if Sources would show HTML, and when offered Sources shows a document starting with `<div class="user-card`

#### Scenario: Open template in editor [e2e]
- **WHEN** the user presses Open template in editor for `user-card` on the Aurelia 2 production build
- **THEN** the editor link is built for `src/components/user-card.html` at line 1

#### Scenario: Aurelia 1 webpack build [e2e]
- **WHEN** the user selects `user-card` on the Aurelia 1 fixture, whose webpack source maps hold no view file
- **THEN** no template entry is shown

### Requirement: Template lookup
The template SHALL be the `.html` source next to the located class file, else the one source named `<component-name>.html`; the Aurelia Vite plugin's build name `<name>.$au.ts` SHALL count as that `.html` file for the editor, which opens the `.html` path. Sources SHALL get a template URL only when the resource there is not a JS module. No other path SHALL be guessed.

#### Scenario: Aurelia 2 sibling [unit]
- **WHEN** the sources hold `src/components/user-card.ts` and `src/components/user-card.html` and the class was located in the first
- **THEN** the template is `src/components/user-card.html`

#### Scenario: Vite build name [unit]
- **WHEN** the sources hold `src/components/user-card.$au.ts` next to the located `src/components/user-card.ts`
- **THEN** the editor gets `src/components/user-card.html`, and Sources gets no URL while DevTools holds the compiled module at `user-card.$au.ts`

#### Scenario: Ambiguous name [unit]
- **WHEN** two sources are named `user-card.html` and no class file was located
- **THEN** no template is found
