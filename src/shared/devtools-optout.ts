// Shared helpers to let applications disable Aurelia DevTools instrumentation
const DISABLE_GLOBAL_KEYS = [
  '__AURELIA_DEVTOOLS_DISABLED__',
  '__AURELIA_DEVTOOLS_DISABLE__',
  'AURELIA_DEVTOOLS_DISABLE',
];

const DISABLE_ATTRIBUTE_VALUES = ['disable', 'disabled', 'off'];

const lowerAttribute = (element: Element | null | undefined, name: string) => (element?.getAttribute(name) || '').toLowerCase();

// A missing window or document throws inside the try and reads as not opted out
export function hasDevtoolsOptedOut(win: Window | any): boolean {
  try {
    if (DISABLE_GLOBAL_KEYS.some((key) => win[key] === true)) return true;
    const doc: Document = win.document;
    const metaContent = lowerAttribute(doc.querySelector('meta[name="aurelia-devtools"]'), 'content');
    return DISABLE_ATTRIBUTE_VALUES.some((value) => metaContent.includes(value))
      || DISABLE_ATTRIBUTE_VALUES.includes(lowerAttribute(doc.documentElement, 'data-aurelia-devtools'));
  } catch {
    return false;
  }
}

export function applyDevtoolsOptOutState(win: Window | any): boolean {
  const disabled = hasDevtoolsOptedOut(win);
  if (disabled) {
    try {
      win.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'disabled';
      win.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = null;
    } catch {
      // Ignore if we cannot write to the window object
    }
  }
  return disabled;
}
