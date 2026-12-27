import { isClearShortcut, isTyping } from '../shared/shortcuts';

/** Physical keys, because Option types another character on a Mac */
const ALT_KEYS: Record<string, string> = { KeyO: 'Alt+O', KeyC: 'Alt+C', KeyE: 'Alt+E', KeyL: 'Alt+L' };

/** The key as `aria-keyshortcuts` writes it; Cmd counts as Control */
function keyOf(event: KeyboardEvent): string | null {
  const mod = event.ctrlKey || event.metaKey;
  if (event.altKey) {
    if (mod || isTyping(event.target)) return null;
    if (event.shiftKey) return event.code === 'KeyO' ? 'Alt+Shift+O' : null;
    return ALT_KEYS[event.code] ?? null;
  }
  if (isClearShortcut(event)) return 'Control+L';
  if (!mod || event.key.toLowerCase() !== 'e') return null;
  return event.shiftKey ? 'Control+Shift+E' : 'Control+E';
}

/** A hidden tab, Settings over the tabs or a closed section; not the container query that moves the inspector's buttons into its menu */
function isCovered(button: Element): boolean {
  for (let element: Element | null = button; element; element = element.parentElement) {
    if (element.hasAttribute('hidden') || (element as HTMLElement).style?.display === 'none') return true;
  }
  return false;
}

/** Presses the first shown button that names the key in `aria-keyshortcuts`, within the open dialog if there is one. A disabled button only keeps the key from Chrome. */
export function pressKeyButton(event: KeyboardEvent): boolean {
  const key = event.defaultPrevented ? null : keyOf(event);
  // A focused value logs itself
  if (!key || (key === 'Alt+L' && document.activeElement?.closest('.property-row'))) return false;
  const scope = document.querySelector('dialog[open]') ?? document;
  const shown = [...scope.querySelectorAll<HTMLButtonElement>(`button[aria-keyshortcuts="${key}"]`)].filter((button) => !isCovered(button));
  if (!shown.length) return false;
  event.preventDefault();
  event.stopPropagation();
  shown.find((button) => !button.disabled && button.getAttribute('aria-disabled') !== 'true')?.click();
  return true;
}
