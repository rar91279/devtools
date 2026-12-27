## MODIFIED Requirements

### Requirement: Router tab keyboard shortcuts
While the Router tab is the visible tab, and with focus anywhere in the panel document, Ctrl/Cmd+F SHALL switch to the Routes sub tab and focus and select the search box, and Alt+O and Alt+C SHALL press Sources and Select in Components of the selected route as "A key presses the visible button" says. The keys SHALL do nothing while the Router tab panel is hidden. Shift+Enter in the tree keeps its meaning. The tab SHALL NOT bind Alt+F, Ctrl+Shift+F, F3 or Ctrl+G.

#### Scenario: Ctrl+F with focus on the tab bar
- **WHEN** focus is on the Router tab button and the user presses Ctrl+F (bridged panel e2e)
- **THEN** the searchbox "Find route" has focus

#### Scenario: Ctrl+F in real DevTools
- **WHEN** the Router tab is shown in the real DevTools panel and Ctrl+F is pressed with focus in the tab (real DevTools over CDP)
- **THEN** "Find route" has focus

#### Scenario: Alt+O opens the route component
- **WHEN** `users/:id` is selected and Alt+O is pressed with focus on the splitter (unit test with a fake host)
- **THEN** `openRouteSource` is called once with that route's id and no target, and the inspector's `openInSources` is not called

#### Scenario: Hidden Router tab ignores shortcuts
- **WHEN** the Components tab is visible and Alt+O or Ctrl+F is pressed (unit test)
- **THEN** the Router tab makes no host call and does not move focus

#### Scenario: Reserved keys left alone
- **WHEN** Alt+F, Ctrl+Shift+F, F3 or Ctrl+G is pressed in the Router tab (unit test)
- **THEN** the tab does not call `preventDefault` and changes no state

#### Scenario: No Chrome shortcut clash
- **WHEN** Alt+F, Ctrl+Shift+F, F3 and Ctrl+G are pressed in the real Router tab (manual check)
- **THEN** Chrome and DevTools handle them as usual

### Requirement: Router shortcuts stay in the panel
A key that acts on the Router tab (Ctrl/Cmd+F, Alt+O, Alt+C, Ctrl/Cmd+L) SHALL be handled on `window` in the capture phase and SHALL be stopped from reaching the DevTools keyboard forwarder on `document`, which would otherwise open the DevTools Find bar and take focus from "Find route". Other keys SHALL pass on unchanged.

#### Scenario: Forwarder sees only keys the tab leaves alone [unit]
- **WHEN** a `document` keydown listener stands in for the DevTools forwarder and Ctrl+F, Alt+C and Ctrl+G are pressed in the visible Router tab
- **THEN** "Find route" has focus and the forwarder sees only Ctrl+G
