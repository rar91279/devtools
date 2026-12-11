## MODIFIED Requirements

### Requirement: Opening and feedback
An `http(s)` editor URL SHALL be requested with `fetch` (see "Editor answer is checked") and any other scheme opened with `window.open`; when the file is not opened, the absolute path SHALL be copied to the clipboard and the message SHALL say why, ending with "The path is copied." (left out when copying fails). Every outcome SHALL be announced with the texts in the scenarios.

#### Scenario: Opened [unit]
- **WHEN** the URL for `src/components/user-card.ts` line 12 is opened with the VS Code preset
- **THEN** "Opened src/components/user-card.ts:12 in VS Code" is announced

#### Scenario: Clipboard fallback [unit]
- **WHEN** the VS Code URL cannot be opened
- **THEN** `<absolute path>:12:1` is copied and "Your editor did not answer. The path is copied." is announced

#### Scenario: Code not found [unit]
- **WHEN** no script contains the function text and the name fallback finds nothing
- **THEN** "Could not find this code in the page's scripts." is shown

#### Scenario: Index map [unit]
- **WHEN** the map has `sections` and a section's `url` cannot be loaded
- **THEN** "Unsupported source map (index map)" is shown

#### Scenario: Missing map [unit]
- **WHEN** the script holding the function has neither a `sourceMappingURL` comment nor a `SourceMap` header
- **THEN** "No source map for <script file>. Turn on source maps in your build to open the original file." is shown and nothing is opened

## ADDED Requirements

### Requirement: Index source maps
Source resolution SHALL read index maps (`sections`) by offsetting each section's mappings and sources, and SHALL fetch a section's `url` once per page.

#### Scenario: Two sections [unit]
- **WHEN** an index map has two sections at line offsets 0 and 40 with different sources
- **THEN** a position on line 2 maps into the first section's source and one on line 45 into the second's

#### Scenario: Section url fetched once [unit]
- **WHEN** a section names `url: "part.js.map"` and two positions in it are located
- **THEN** `part.js.map` is fetched once and both positions map

#### Scenario: Index-mapped function [e2e]
- **WHEN** on the v2 fixture the user chooses Open in editor for a function from the index-mapped script (test URL template)
- **THEN** the opened URL names its original source file

### Requirement: Source map from the response header
When a script has no `sourceMappingURL` comment, source resolution SHALL use its `SourceMap` or `X-SourceMap` response header, requesting the script at most once per page and not at all while a comment exists.

#### Scenario: SourceMap header [unit]
- **WHEN** `app.js` has no comment and its response carries `SourceMap: app.js.map`, or only `X-SourceMap: app.js.map`
- **THEN** `app.js.map` is loaded and the position maps

#### Scenario: No request while a comment exists [unit]
- **WHEN** `app.js` from `getResources` has a `sourceMappingURL` comment
- **THEN** the script itself is not requested

### Requirement: Inline script sources
Source resolution SHALL find code in the inline `<script>` blocks of the inspected document at its line and column in the HTML, and SHALL map it through a `sourceMappingURL` comment inside the block.

#### Scenario: Inline script block [unit]
- **WHEN** a function's text is in the second inline `<script>` of the document, starting on line 30, with an inline `sourceMappingURL` data URL
- **THEN** it is found at its line in the HTML and mapped through that map to its original file

#### Scenario: Inline script function [e2e]
- **WHEN** on the v2 fixture the user opens a stack site in the fixture's inline script
- **THEN** the original file of that inline script is opened, not the HTML page
