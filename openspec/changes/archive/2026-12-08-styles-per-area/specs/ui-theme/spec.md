## ADDED Requirements

### Requirement: Shared component styles load with each surface's entry stylesheet
The styles of components used by both surfaces SHALL live in `src/sidebar/styles/*.css`, each imported exactly once, in cascade order, by `src/sidebar/sidebar-app.css`, which holds no rule of its own. No stylesheet SHALL sit next to the `.html` of a component registered on both surfaces, because it would be emitted with the shared script chunk, which neither page links. Panel-only components MAY pair their own `foo.css`.

#### Scenario: Every shared stylesheet is imported once [unit]
- **WHEN** `src/sidebar/sidebar-app.css` and the files in `src/sidebar/styles/` are read
- **THEN** each file in `src/sidebar/styles/` appears in exactly one `@import` of `sidebar-app.css`, and `sidebar-app.css` contains no rule outside its `@import`s

#### Scenario: No paired stylesheet for a shared component [unit]
- **WHEN** the components registered in both `src/sidebar/main.ts` and `src/panel/main.ts` are listed
- **THEN** none of them has a `.css` file next to its `.html`
