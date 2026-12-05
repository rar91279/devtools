export interface Shortcut {
  keys: string;
  where: string;
  action: string;
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable);

/** Ctrl+L / Cmd+L clears the recording of the active tab; text fields keep the key */
export const isClearShortcut = (event: KeyboardEvent): boolean =>
  (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'l' && !isTyping(event.target);

/** The one list of keyboard shortcuts; tests/shortcuts.spec.ts keeps it equal to shortcuts.adoc */
export const SHORTCUTS: Shortcut[] = [
  { keys: 'Alt+[ / Alt+] (de-DE: Alt+Ü / Alt++)', where: 'Panel', action: 'Previous / next tab' },
  { keys: '? (de-DE: Shift+ß)', where: 'Panel, pane', action: 'Show keyboard shortcuts in Settings (not while typing in a text field)' },
  { keys: 'Alt+P', where: 'Panel, pane', action: 'Start or stop the picker' },
  { keys: 'Esc', where: 'While picking', action: 'Cancel the picker' },
  { keys: 'Alt+H', where: 'Panel, pane', action: 'Toggle hover highlight' },
  { keys: 'Alt+U', where: 'Panel, pane', action: 'Toggle Flash components on update' },
  { keys: 'Alt+E', where: 'Inspector', action: 'Reveal in Elements' },
  { keys: 'Alt+O', where: 'Inspector', action: 'Open in Sources' },
  { keys: 'Alt+Shift+O', where: 'Inspector', action: 'Open in editor (not while typing in a text field)' },
  { keys: 'Alt+S', where: 'Inspector (panel)', action: "Show the component's container in Services" },
  { keys: 'Alt+L', where: 'Inspector, Services, Store', action: 'Log the focused value, or the component, to the console' },
  { keys: 'Alt+Enter', where: 'Any tree (Components, Reactivity, ...)', action: 'Open the focused row, same as a double click (Components: Reveal in Elements; Reactivity: jump to the binding or node)' },
  { keys: 'W / B', where: 'Focused property row', action: 'Toggle Watch / Break on change' },
  { keys: 'Ctrl+F / Cmd+F', where: 'Components, Timeline, Services, Router, Messaging, inspector', action: 'Focus the search or filter (inside the inspector: Filter properties)' },
  { keys: 'Ctrl+E / Cmd+E', where: 'Timeline', action: 'Start or stop recording' },
  { keys: 'Ctrl+E / Cmd+E', where: 'Profiler', action: 'Start or stop recording' },
  { keys: 'Ctrl+Shift+E / Cmd+Shift+E', where: 'Timeline', action: 'Reload the page and record from the start' },
  { keys: 'Ctrl+L / Cmd+L', where: 'Timeline, Store, Messaging (Messages), Profiler', action: 'Clear the recording (not while typing in a text field)' },
  { keys: '1 to 5', where: 'Timeline list', action: 'Toggle a layer' },
  { keys: 'Alt+Enter', where: 'Timeline list', action: "Select the row's component" },
  { keys: 'Ctrl+C / Cmd+C', where: 'Timeline list', action: 'Copy the row' },
  { keys: 'Shift+Enter', where: 'Timeline stack frame', action: 'Open the frame in your editor (Enter: in Sources)' },
  { keys: 'Alt+C', where: 'Router', action: 'Select in Components' },
  { keys: 'Alt+O', where: 'Router', action: "Open the selected route's component in Sources" },
  { keys: 'Enter / Shift+Enter', where: 'Find component (Components), Find route', action: 'Next / previous match' },
  { keys: 'Shift+Enter', where: 'Router tree', action: 'Copy the route path into Navigate' },
  { keys: 'Shift+Enter', where: 'Router Navigate field', action: 'Test the path without navigating' },
  { keys: 'Alt+O / Alt+C / Alt+L', where: 'Messaging', action: "Subscribers: open the selected subscriber in Sources / select the listener's component / log it to the console. Messages: Alt+L logs the selected payload" },
  { keys: 'Enter', where: 'Store log', action: 'Jump to state' },
  { keys: 'Shift+R', where: 'Store', action: 'Reset' },
  { keys: 'Ctrl+K / Cmd+K', where: 'Store', action: 'Clear action log (old key, kept for this release; use Ctrl+L)' },
  { keys: 'Ctrl+Enter / Cmd+Enter', where: 'Store editor', action: 'Dispatch the action, or apply the imported state' },
];
