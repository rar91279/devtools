## ADDED Requirements

### Requirement: Frame rows
Each iframe with an Aurelia app and a distinct URL SHALL show as a row "iframe <host/path>" (title the full URL, badge with its Aurelia version) after the children of the component that renders the iframe, or at the end of the top level when no owner is found. At most 8 frame rows SHALL be listed, then "<n> more frames not listed". Frames DevTools cannot evaluate SHALL show "(cannot inspect)" and not expand. Frame rows SHALL start collapsed, except when the top frame has no app.

#### Scenario: Owner placement [unit]
- **GIVEN** `getFrameHosts()` reports the iframe `http://localhost:4174/` inside component `aui-2`
- **WHEN** the tree renders
- **THEN** the row "iframe localhost:4174/" is the last child of `aui-2`

#### Scenario: Lazy read [unit]
- **WHEN** a frame row is collapsed
- **THEN** no tree is read in that frame; expanding it reads it once and shows its components

#### Scenario: Top frame without an app [e2e]
- **WHEN** the panel opens on `frames-v1.html`, then on `frames.html`
- **THEN** the frame rows are expanded and show the iframe apps' components

### Requirement: Selected frame row
A selected frame row SHALL show "This row is an iframe. Expand it to see its app." in place of the inspector and select no component. Selecting the row "<n> more frames not listed" SHALL hide the inspector, select no component and say "The tree lists the first 8 frames only."

#### Scenario: Frame row selected [unit]
- **WHEN** the user selects the row "iframe localhost:4173/"
- **THEN** the inspector area shows "This row is an iframe. Expand it to see its app." and no component is selected

#### Scenario: More-frames row selected [unit]
- **WHEN** the user selects the row "2 more frames not listed"
- **THEN** the inspector area shows "The tree lists the first 8 frames only." and no component is selected

### Requirement: Components in frames
Selecting a component inside a frame row SHALL inspect it in its frame (inspector, editing, hover highlight, Reveal in Elements, console references) without mounting the Components tab again. Rows inside a frame SHALL have the key `aui-N@<frame URL>`; top-frame keys SHALL stay `aui-N`.

#### Scenario: Inspect the iframe app
- **WHEN** the user expands the same-origin iframe's row on `frames.html` and selects `counter`
- **THEN** the inspector shows `counter`, editing `value` updates the iframe, hovering its row highlights it inside the iframe, and the toolbar shows "App in localhost:4173/"

#### Scenario: Cross-origin iframe
- **WHEN** the user expands the cross-origin iframe's row and selects a component
- **THEN** the hook is installed in that frame and the inspector shows the component

#### Scenario: Same ids in two frames [unit]
- **WHEN** the top frame and an iframe both have `aui-3`
- **THEN** the rows have the keys `aui-3` and `aui-3@http://localhost:4173/` and selecting either inspects the right component

### Requirement: Other tabs follow the selected frame
The tabs other than Components SHALL follow the frame of the selected component, mounting again when it changes. While that frame is not the top frame the toolbar SHALL show "App in <host/path>" (title the full URL), and a change SHALL be announced as "Other tabs now show the app in <host/path>." ("... in the top frame." back in the top frame). When the top frame has no app, the other tabs SHALL follow the first iframe app.

#### Scenario: Other tabs follow [unit]
- **WHEN** a component in `http://localhost:4174/` is selected after one in the top frame
- **THEN** every tab except Components mounts again against that frame and the announcement is made
