## ADDED Requirements

### Requirement: Component class on an unbundled dev server
Open in editor for a component class SHALL find the class when the page is served by a Vite dev server (one script per module, inline source maps, `?t=` and `?import` query URLs), on every surface (panel, Elements pane, Sources pane), and SHALL NOT show "Could not find this code in the page's scripts" when the class text is in a served module.

#### Scenario: Vite dev server [e2e]
- **GIVEN** the v2 fixture served by `vite --port 4193 --strictPort`, a project root set, and the panel's custom-scheme opener replaced by a recording stub
- **WHEN** the user presses Open in editor for `user-card` and then for `app`
- **THEN** the stub records one link containing `src/components/user-card.ts` and one containing `src/app.ts`, and the inspector announces "Opened" both times

#### Scenario: After a reload [e2e]
- **WHEN** the page is reloaded with DevTools open and Open in editor runs for `user-card` again
- **THEN** the stub records a link containing `src/components/user-card.ts`

#### Scenario: Measured dev-server shapes [unit]
- **GIVEN** the script list, resource types, module texts and inline map `sources` recorded from the dev server in the design Results
- **WHEN** the locator looks up the `user-card` class text
- **THEN** it returns `src/components/user-card.ts` with the class's line
