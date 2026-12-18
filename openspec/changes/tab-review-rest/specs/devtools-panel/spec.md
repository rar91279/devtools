## ADDED Requirements

### Requirement: Shortcuts in the palette
A palette entry whose action has a shortcut in `src/shared/shortcuts.ts` SHALL show it in the entry's detail slot as `<kbd>` (the picker Alt+P, Highlight on hover Alt+H, Track updates Alt+U, Keyboard shortcuts ?); toggle entries SHALL use the setting's own label after the verb ("Turn off Highlight on hover").

#### Scenario: Track updates [unit]
- **WHEN** the palette lists the Track updates toggle
- **THEN** the entry reads "Turn on Track updates" and its detail slot shows "Alt+U"

## MODIFIED Requirements

### Requirement: Tab keyboard navigation
The tab list SHALL use automatic activation with roving tabindex: arrow keys move focus and selection together, Home/End go to the first/last tab, and movement wraps at the ends.

#### Scenario: Right and Left arrows move the selection
- **WHEN** focus is on the Components tab and the user presses ArrowRight
- **THEN** the Services tab is focused and has `aria-selected="true"`, Components has `aria-selected="false"`
- **AND** pressing ArrowLeft returns focus and selection to Components

#### Scenario: Wrap and Home/End
- **WHEN** focus is on the last tab and the user presses ArrowRight
- **THEN** Overview is focused and selected
- **AND** End selects the last tab and Home selects Overview

#### Scenario: Alt+] and Alt+[ cycle tabs by physical key
- **WHEN** focus is anywhere in the panel in real DevTools outside a text field, Store is selected and the user presses Alt+] and then Alt+[
- **THEN** Messaging is selected and then Store again, and DevTools still shows the Aurelia panel
- **AND** the keys are matched by `event.code` BracketRight / BracketLeft, so on a de-DE layout Alt++ and Alt+Ü do the same
- **AND** the tab list has `aria-keyshortcuts="Alt+BracketLeft Alt+BracketRight"` and the title "Previous / next tab: Alt+[ / Alt+]. Commands: Ctrl+K"
- **AND** no tab's own title names the Alt keys
- **AND** the narrow-width tab menu button is titled "<active tab> tab is open: choose another tab" and each menu item carries its tab title

#### Scenario: Alt+] from Components
- **WHEN** Components is selected and the user presses Alt+]
- **THEN** Services is selected

#### Scenario: Ctrl+[ and Ctrl+] stay with DevTools
- **WHEN** the user presses Ctrl+] in the Aurelia panel in real DevTools
- **THEN** the panel does not handle or stop the key, and DevTools switches to the next DevTools panel
- **AND** AltGr (Ctrl+Alt), Alt+Shift, Alt+Meta, and Alt+[ / Alt+] typed in an input or textarea do not cycle tabs

#### Scenario: Single tab stop
- **WHEN** the tab list is rendered
- **THEN** only the selected tab has `tabindex="0"` and the others have `tabindex="-1"`

#### Scenario: Tab tooltips
- **WHEN** the user hovers a panel tab
- **THEN** its title starts with the tab label and says what the tab shows, for example Timeline: "Timeline: DOM events, messages, navigations, errors and warnings over time"

### Requirement: Timeline tab title names every layer
The Timeline tab's title SHALL be "Timeline: DOM events, messages, navigations, errors and warnings over time".

#### Scenario: Title text [unit]
- **WHEN** the panel tab list is read
- **THEN** the Timeline entry's title is "Timeline: DOM events, messages, navigations, errors and warnings over time"
