## ADDED Requirements

### Requirement: Open in editor action
Every place that offers Open in Sources (inspector `⋯` menu and Errors rows, Router route detail, Messaging subscriber rows, Timeline event detail) SHALL also offer "Open in editor" with the same availability rules. Without a project root the action SHALL stay focusable with `aria-disabled="true"` and the title "Set a project root in Settings to open files in your editor.".

#### Scenario: No project root [unit]
- **WHEN** the inspector menu opens with an empty project root
- **THEN** "Open in editor" has `aria-disabled="true"` and that title

#### Scenario: Aurelia 1 component [unit]
- **WHEN** the selected component is from an Aurelia 1 app
- **THEN** "Open in editor" is unavailable with the title "Not supported in Aurelia 1"

### Requirement: Source resolution through scripts and source maps
For a function target, the debug host SHALL take the function's source text from the page, find it in the page's scripts from `chrome.devtools.inspectedWindow.getResources()`, map the generated position through the script's source map (inline `data:` or fetched) and resolve the original source path. For a stack-site target it SHALL map the site's URL, line and column the same way. Script texts and decoded maps SHALL be cached per page and dropped on navigation.

#### Scenario: Component class
- **WHEN** the project root is set, the template is a test URL and the user chooses "Open in editor" for `user-card` on the v2 fixture
- **THEN** the opened URL contains `src/components/user-card.ts` and the class's line

#### Scenario: Messaging subscriber site
- **WHEN** the user chooses "Open in editor" on the `counter:changed` page subscriber
- **THEN** the opened URL points into the fixture's original subscriber file, not the bundle

#### Scenario: VLQ mapping [unit]
- **WHEN** `originalPositionFor` is asked for a generated position covered by a hand-written map
- **THEN** it returns the expected source, line and column

### Requirement: Fallback by component name
When the function text is not found in any script, the debug host SHALL match the component's name (inspector components and Router route components) (`user-card`) and class name (`UserCard`) against the basenames of the cached maps' sources and open the single match at line 1.

#### Scenario: Several matches [unit]
- **WHEN** two sources are named `user-card.ts`
- **THEN** nothing is opened and the message "Several files match user-card: <paths>" is shown

### Requirement: Paths stay inside the project root
The debug host SHALL put only paths inside the configured project root into an editor URL; a resolved path outside it SHALL give "The source file is outside the project root." and open nothing.

#### Scenario: Escape attempt [unit]
- **WHEN** a map source resolves to `../../../secret.txt` relative to the root
- **THEN** no URL is built and the message is shown

### Requirement: Opening and feedback
An `http(s)` editor URL SHALL be requested with `fetch` in `no-cors` mode and any other scheme opened with `window.open`; when the URL cannot be opened, the absolute path SHALL be copied to the clipboard instead. Every outcome SHALL be announced with the texts in the scenarios.

#### Scenario: Opened [unit]
- **WHEN** the URL for `src/components/user-card.ts` line 12 is opened with the VS Code preset
- **THEN** "Opened src/components/user-card.ts:12 in VS Code" is announced

#### Scenario: Clipboard fallback [unit]
- **WHEN** opening the URL throws
- **THEN** `<absolute path>:12:1` is copied and "Copied src/components/user-card.ts:12. Open it in your editor." is announced

#### Scenario: Code not found [unit]
- **WHEN** no script contains the function text and the name fallback finds nothing
- **THEN** "Could not find this code in the page's scripts." is shown

#### Scenario: Index map [unit]
- **WHEN** the map has `sections`
- **THEN** "Unsupported source map (index map)" is shown

#### Scenario: Missing map [unit]
- **WHEN** the script holding the function has no `sourceMappingURL`
- **THEN** "No source map for <script file>. Ship source maps to open the original file." is shown and nothing is opened
