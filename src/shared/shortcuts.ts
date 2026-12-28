export interface Shortcut {
  keys: string;
  where: string;
  action: string;
}

export const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, select') || target.isContentEditable);

/** Ctrl+L / Cmd+L clears the recording of the active tab; text fields keep the key */
export const isClearShortcut = (event: KeyboardEvent): boolean =>
  (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'l' && !isTyping(event.target);

/** Ctrl+F / Cmd+F, or / when no text field has the focus; Shift is allowed for / because de-DE types it as Shift+7 */
export const isFindShortcut = (event: KeyboardEvent): boolean =>
  event.key === '/'
    ? !event.ctrlKey && !event.metaKey && !event.altKey && !isTyping(event.target)
    : (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f';

/** The one list of keyboard shortcuts; tests/shortcuts.spec.ts keeps it equal to shortcuts.adoc */
export const SHORTCUTS: Shortcut[] = [
  { keys: 'Alt+[ / Alt+] (de-DE: Alt+Ü / Alt++)', where: 'Panel', action: 'Previous / next tab' },
  { keys: 'Ctrl+K / Cmd+K', where: 'Panel', action: 'Run a command: go to a tab, run a panel action, record, or select a component or service' },
  { keys: '? (de-DE: Shift+ß)', where: 'Panel, Elements pane', action: 'Show the keyboard shortcuts (not while typing in a text field)' },
  { keys: 'Alt+P', where: 'Panel, Elements pane', action: 'Start or stop the picker' },
  { keys: 'Shift+click', where: 'While picking', action: 'Select the component and open it in your editor' },
  { keys: 'Esc', where: 'While picking', action: 'Cancel the picker' },
  { keys: 'Alt+H', where: 'Panel, pane', action: 'Toggle hover highlight' },
  { keys: 'Alt+U', where: 'Panel, pane', action: 'Toggle Track updates' },
  { keys: 'Alt+O', where: 'Any details with the button', action: 'Open in Sources' },
  { keys: 'Alt+Shift+O', where: 'Any details with the button', action: 'Open in editor' },
  { keys: 'Alt+C', where: 'Any details with the button', action: 'Select in Components' },
  { keys: 'Alt+E', where: 'Any details with the button', action: 'Reveal in Elements' },
  { keys: 'Alt+L', where: 'Any details with the button', action: 'Log to console; with the focus on a value it logs that value' },
  { keys: 'Ctrl+Space', where: 'Evaluate', action: 'List the members of the component (puts this. before a bare word)' },
  { keys: 'Alt+S', where: 'Inspector (panel)', action: "Show the component's container in Services" },
  { keys: 'Alt+Enter', where: 'Components tree', action: 'Reveal in Elements, same as a double click' },
  { keys: 'Enter / Esc', where: 'Any list with details', action: 'Go to the details / back to the row' },
  { keys: '→ / ←', where: 'Focused property row', action: 'Open or close the value; go to its first row / back to its parent' },
  { keys: 'F2', where: 'Focused property row', action: 'Edit the value' },
  { keys: 'Shift+F10', where: 'Focused property row', action: 'Open the menu of the row' },
  { keys: 'W / B', where: 'Focused property row', action: 'Log changes to console / Pause when it changes' },
  { keys: 'Ctrl+F / Cmd+F or /', where: 'Components, Timeline, Services, Router, Messaging, Profiler, Resources, Store, i18n, Problems, reactivity graph, Elements pane, inspector', action: 'Focus the search or filter (inside the inspector: Filter properties; / not while typing in a text field)' },
  { keys: 'Shift+click', where: 'A stack frame', action: 'Open the frame in your editor' },
  { keys: '+ / - / 0', where: 'Profiler Waterfall, reactivity graph', action: 'Zoom in / zoom out / show everything' },
  { keys: 'Ctrl+E / Cmd+E', where: 'Timeline, Profiler, Memory, Messaging (Messages), Store, i18n (Missing)', action: 'Start or stop recording; in Messaging and Store pause or resume it' },
  { keys: 'Ctrl+Shift+E / Cmd+Shift+E', where: 'Timeline', action: 'Reload the page and record from the start' },
  { keys: 'Ctrl+Shift+E / Cmd+Shift+E', where: 'Profiler', action: 'Reload the page and record from the start' },
  { keys: 'Ctrl+L / Cmd+L', where: 'Timeline, Store, Messaging (Messages), Router (History), Profiler, Memory, i18n (Missing), Problems', action: 'Clear the recording (not while typing in a text field)' },
  { keys: '1 to 6', where: 'Timeline list', action: 'Toggle a type (6: Plugins, when shown)' },
  { keys: 'Alt+Enter', where: 'Timeline list, Problems', action: "Select the row's component" },
  { keys: 'Ctrl+C / Cmd+C', where: 'Timeline list', action: 'Copy the row' },
  { keys: 'Alt+Enter', where: 'Messaging names', action: 'Go to the subscribers of the name' },
  { keys: 'Alt+Enter', where: 'Messaging subscribers', action: "Open the subscriber's code, or select its component" },
  { keys: 'Alt+Enter', where: 'Router routes', action: 'Use in Navigate for the focused route' },
  { keys: 'Enter / Shift+Enter', where: 'Find component (Components), Find route, Find in graph', action: 'Next / previous match' },
  { keys: 'Ctrl+Enter / Cmd+Enter', where: 'Store editor, Messaging payload', action: 'Dispatch the action, apply the imported state, or publish the message' },
];
