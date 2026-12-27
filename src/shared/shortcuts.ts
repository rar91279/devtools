export interface Shortcut {
  keys: string;
  where: string;
  action: string;
}

export const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);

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
  { keys: 'Ctrl+K / Cmd+K', where: 'Panel', action: 'Run a command: go to a tab, run a panel action or select a component' },
  { keys: '? (de-DE: Shift+ß)', where: 'Panel, pane', action: 'Show the keyboard shortcuts (not while typing in a text field)' },
  { keys: 'Alt+P', where: 'Panel, pane', action: 'Start or stop the picker' },
  { keys: 'Esc', where: 'While picking', action: 'Cancel the picker' },
  { keys: 'Alt+H', where: 'Panel, pane', action: 'Toggle hover highlight' },
  { keys: 'Alt+U', where: 'Panel, pane', action: 'Toggle Track updates' },
  { keys: 'Alt+E', where: 'Inspector (panel, Sources)', action: 'Reveal in Elements' },
  { keys: 'Alt+O', where: 'Inspector (panel, Elements pane)', action: 'Open in Sources' },
  { keys: 'Alt+Shift+O', where: 'Inspector', action: 'Open in editor (not while typing in a text field)' },
  { keys: 'Ctrl+Space', where: 'Evaluate', action: 'List the members of the component (puts this. before a bare word)' },
  { keys: 'Alt+S', where: 'Inspector (panel)', action: "Show the component's container in Services" },
  { keys: 'Alt+L', where: 'Inspector, Services, Store, and payload rows in Messaging and Timeline', action: 'Log the focused value, or the component, to the console' },
  { keys: 'Alt+Enter', where: 'Any tree (Components, ...)', action: 'Open the focused row, same as a double click (Components: Reveal in Elements)' },
  { keys: 'Enter / Esc', where: 'Any list with details', action: 'Go to the details / back to the row' },
  { keys: '→ / ←', where: 'Focused property row', action: 'Open or close the value; go to its first row / back to its parent' },
  { keys: 'W / B', where: 'Focused property row', action: 'Log changes to console / Pause when it changes' },
  { keys: 'Ctrl+F / Cmd+F or /', where: 'Components, Timeline, Services, Router, Messaging, Profiler, Resources, Store, i18n, Problems, inspector', action: 'Focus the search or filter (inside the inspector: Filter properties; / not while typing in a text field)' },
  { keys: 'Ctrl+E / Cmd+E', where: 'Timeline', action: 'Start or stop recording' },
  { keys: 'Ctrl+E / Cmd+E', where: 'Profiler', action: 'Start or stop recording' },
  { keys: 'Ctrl+E / Cmd+E', where: 'Memory', action: 'Start or stop recording creations' },
  { keys: 'Ctrl+Shift+E / Cmd+Shift+E', where: 'Timeline', action: 'Reload the page and record from the start' },
  { keys: 'Ctrl+Shift+E / Cmd+Shift+E', where: 'Profiler', action: 'Reload the page and profile from the start' },
  { keys: 'Ctrl+L / Cmd+L', where: 'Timeline, Store, Messaging (Messages), Profiler, Memory', action: 'Clear the recording (not while typing in a text field)' },
  { keys: '1 to 6', where: 'Timeline list', action: 'Toggle a layer (6: Plugins, when shown)' },
  { keys: 'Alt+Enter', where: 'Timeline list', action: "Select the row's component" },
  { keys: 'Ctrl+C / Cmd+C', where: 'Timeline list', action: 'Copy the row' },
  { keys: 'Alt+C', where: 'Router', action: 'Select in Components' },
  { keys: 'Alt+O', where: 'Router', action: "Open the selected route's component in Sources" },
  { keys: 'Alt+Enter', where: 'Router routes', action: 'Use in Navigate for the focused route' },
  { keys: 'Enter / Shift+Enter', where: 'Find component (Components), Find route', action: 'Next / previous match' },
  { keys: 'Shift+Enter', where: 'Router Navigate field', action: 'Check which route matches without navigating' },
  { keys: 'Alt+O / Alt+C / Alt+L', where: 'Messaging', action: "Subscribers: open the selected subscriber in Sources / select the subscriber's component / log it to the console. Messages: Alt+L logs the selected payload" },
  { keys: 'Ctrl+Enter / Cmd+Enter', where: 'Store editor', action: 'Dispatch the action, or apply the imported state' },
];
