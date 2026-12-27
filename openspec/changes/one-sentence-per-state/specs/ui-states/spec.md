## ADDED Requirements

### Requirement: One sentence for one state
Each of these states SHALL have one sentence, held once in `src/shared` and used on every surface: the component is gone, "This component is no longer on the page."; the hook does not answer, "The page did not answer. Reload the page."; an action failed, "Could not <action>"; a filter hides everything, `No <things> match "<query>".` with a button that clears it. Empty texts SHALL stand at the same position in every pane. Internal names SHALL NOT be shown.

#### Scenario: Sentences stand once [unit]
- **WHEN** the sources of the panel and the panes are read
- **THEN** no template or view model holds one of these sentences or an older wording itself

## MODIFIED Requirements

### Requirement: Reload offered only without the pre-hook
The variant B notice SHALL contain one `<button type="button">` "Reload page" that calls `debugHost.reloadInspectedPage()` once per activation, on both surfaces. No other notice SHALL offer a reload, and the UI SHALL never reload the page by itself.

#### Scenario: Not detected, variant B
- **WHEN** the detection reply is `{ state: 'not-found', hasPreHook: false }` on `panel.html` or `sidebar.html`
- **THEN** "No Aurelia app detected" and text saying the extension was not active when the page loaded are visible, with one "Reload page" button
- **AND** activating it calls the debug host's reload method exactly once

#### Scenario: No automatic reload
- **WHEN** a surface stays in variant B for longer than one detection poll interval
- **THEN** the reload method has not been called
