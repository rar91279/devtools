## ADDED Requirements

### Requirement: Stack sites open the original file first
For a stack site (error, Timeline row, Messaging subscriber, page lookup returning a site), the debug host SHALL map the site through the page's source map and call `chrome.devtools.panels.openResource` with the original source URL first. When the site has no map, the original is not found, or `openResource` reports `isError`, it SHALL open the bundle position. It SHALL never pass a `file:` URL to `openResource`.

#### Scenario: Original URL first [unit]
- **WHEN** a site in `assets/index.js` line 3 column 10 maps to `../../src/components/broken-widget.ts` line 12
- **THEN** `openResource` is called once with `http://localhost:4173/src/components/broken-widget.ts`, line 11 and the mapped 0-based column

#### Scenario: Error status falls back to the bundle [unit]
- **WHEN** the first `openResource` callback receives `{ isError: true, code: 'E_NOTFOUND' }`
- **THEN** `openResource` is called a second time with the bundle URL and 0-based position

#### Scenario: Webpack originals named as DevTools names them [unit]
- **WHEN** the map names `webpack://fixture/./src/components/message-log.js`
- **THEN** `webpack://fixture/src/components/message-log.js` (dot segments removed, as DevTools does) is passed to `openResource`

#### Scenario: Error row opens the original [e2e]
- **WHEN** the broken widget error is recorded and the user picks Open in Sources on its Timeline row in the real DevTools panel
- **THEN** Sources shows a URL ending in `src/components/broken-widget.ts`, not `assets/index-*.js`

#### Scenario: Workspace file wins [e2e]
- **GIVEN** the temp profile has the v2 fixture folder in `devtools.file_system_paths`
- **WHEN** the user picks Open in Sources on `user-card` in the inspector and on the broken widget error row
- **THEN** Sources shows a `file:///…/aurelia-app/src/components/…` URL both times

### Requirement: Site open outcome is announced
Every site open SHALL announce one of: "Opened <relative path>:<line> in Sources"; "Opened <bundle file>:<line> in Sources. This is compiled code: the script has no source map."; "Opened <bundle file>:<line> in Sources. This is compiled code: DevTools has not loaded the original file."; "Could not open <file>:<line> in Sources. Reload the page with DevTools open and try again.".

#### Scenario: Failure reported [unit]
- **WHEN** both `openResource` calls receive an error status
- **THEN** the result is `{ ok: false }` with the "Could not open …" message, never success

#### Scenario: No map [unit]
- **WHEN** the bundle has no `sourceMappingURL`
- **THEN** the bundle opens and the "the script has no source map" message is announced

### Requirement: Open disabled when the class is unknown
When the component's definition reports `hasType: false`, the inspector's Open in Sources and Open in editor SHALL stay focusable with `aria-disabled="true"` and the title "This Aurelia version does not report the component class, so there is nothing to open.", and activating them SHALL do nothing.

#### Scenario: No type [unit]
- **WHEN** `getDefinition` returns `hasType: false` for an Aurelia 2 component
- **THEN** both buttons have `aria-disabled="true"` and that title, and no eval is made on click

## MODIFIED Requirements

### Requirement: Navigation errors
A result of `false` or a `HookCallError` (per `isHookCallError`) from Reveal, Open or Scroll SHALL render an inline `.notice-error` (`role=alert`) under the inspector header with a sentence that names the reason and one next step, followed by a "Why?" link to the user guide's Troubleshooting section. Texts for `false`: Open "Could not open the component class in Sources. Reload the page with DevTools open and try again."; Reveal "This component is no longer on the page. Select it again."; Scroll "This component has nothing rendered to scroll to.". A `HookCallError` names the failed action followed by ": <error>": "Could not open the component class in Sources", "Could not reveal the component in Elements", "Could not scroll the component into view"; an Open in editor failure is "Could not open the component class in your editor: <opener message>". The notice SHALL clear on the next selection.

#### Scenario: False result shows an error
- **WHEN** the mocked eval returns `false` for Open in Sources
- **THEN** a `.notice-error` with `role=alert` contains "Could not open the component class in Sources. Reload the page with DevTools open and try again." and a link "Why?", and it is gone after selecting another component

#### Scenario: Error object shows its message
- **WHEN** the mocked eval returns `{ error: "boom" }` for Reveal
- **THEN** the notice text contains "Could not reveal the component in Elements: boom"
