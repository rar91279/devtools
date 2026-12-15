const MIN_PX = 200;
const STEP_PX = 4;
const followed = new WeakSet<Element>();

/** Sizes a DevTools sidebar pane to its page's content: at least 200 px, at most the DevTools window (100vh there) */
export function followContentHeight(pane: { setHeight(height: string): void }, root: Element): void {
  if (followed.has(root)) return;
  followed.add(root);
  let sent = 0;
  // The pane's own constructor: the element lives in the pane's document, not the devtools page's
  const Observer = (root.ownerDocument.defaultView as (Window & typeof globalThis) | null)?.ResizeObserver;
  if (!Observer) return;
  new Observer(([entry]) => {
    const height = Math.max(MIN_PX, Math.ceil(entry.contentRect.height));
    if (Math.abs(height - sent) < STEP_PX) return;
    sent = height;
    pane.setHeight(`min(${height}px, 100vh)`);
  }).observe(root);
}
