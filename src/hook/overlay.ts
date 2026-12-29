import { listen as addListener } from './listen';
import type { HighlightRequest, PickedPayload, PickerHoverPayload } from '../shared/types';
import { isV1Containerless, viewsOf } from './tree';
import { componentName, v1ComponentType } from './v1';
import { hostedV2, isCustomElement, isFunction, maxOf, minOf, round, valuesOf } from './natives';

// Public Aurelia controller members only (capabilities §1): host, nodes, location, definition, vmKind, viewModel
type Controller = any;

export interface OverlayDeps {
  /** Aurelia 1: finds the component without a host element that rendered a node */
  v1Placed?: () => (node: any) => any;
  getController: (id: string) => Controller | null;
  /** Also returns a deactivated controller while the page still holds it; defaults to getController */
  getStoredController?: (id: string) => Controller | null;
  /** Also knows the parent of an unbound controller; defaults to controller.parent */
  parentOf?: (controller: Controller) => Controller | null;
  getInstanceId: (controller: Controller) => string;
  emit: (kind: 'picked' | 'picker-cancelled' | 'picker-hover', payload: PickedPayload | PickerHoverPayload | Record<string, never>) => void;
}

export type Overlay = ReturnType<typeof createOverlay>;

interface Target {
  rect: DOMRect;
  name: string;
  containerless: boolean;
}

const LABEL_HEIGHT = 20;
const BOX_PADDING = 4;
const ARROWS = { top: '↑', bottom: '↓', left: '←', right: '→' } as const;

// Fixed palette: the page cannot read extension tokens (tokens.css --accent is the same magenta)
export const ACCENT = '#b6307f';

// What the picker and the updates share. It stands behind the own rules of each, so forced colours win; without spaces, because the build does not minify it
export const LABEL_CSS = `.box{position:absolute;box-sizing:border-box}
.label{background:#202124;color:#e8eaed;font:11px/16px system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.name{color:#f09ac9}
@media (forced-colors:active){.box{border-color:Highlight;background:none}.label,.name,.tag{background:Canvas;color:CanvasText}}`;

export const PICKER_CSS = `.box{inset:-${BOX_PADDING}px;border:1px solid ${ACCENT};background:rgba(182,48,127,0.15)}
[hidden]{display:none}
.label{position:fixed;box-sizing:border-box;max-width:100vw;padding:2px 6px;border-radius:2px}
.tag{color:#9aa0a6}
.catcher{position:fixed;inset:0;pointer-events:auto;cursor:crosshair}
${LABEL_CSS}`;

const isElement = (node: unknown): node is Element => !!node && (node as Node).nodeType === 1;
export const elementLabel = (el: Element): string => {
  const tag = el.tagName.toLowerCase();
  return el.id ? `${tag}#${el.id}` : el.classList[0] ? `${tag}.${el.classList[0]}` : tag;
};
const isAttribute = (c: Controller) => c.vmKind === 'customAttribute' && !c.definition?.isTemplateController;
const hasElementHost = (c: Controller) => isElement(c.host) && (isAttribute(c) || isCustomElement(c));

function viewHolds(view: Controller, target: Node): boolean {
  const last = view.nodes?.lastChild;
  for (let node: Node | null = view.nodes?.firstChild ?? null; node; node = node === last ? null : node.nextSibling) {
    if (node === target || node.contains(target)) return true;
  }
  return false;
}

// The tree shows template controllers (if, repeat, promise) as rows, but their views carry no $au, so descend from the found component
function innermostTemplateController(owner: Controller, target: Node): Controller {
  let current = owner;
  let children: Controller[] = owner.children ?? [];
  descend: for (;;) {
    for (const tc of children) {
      if (tc?.vmKind !== 'customAttribute' || !tc.definition?.isTemplateController || tc.isActive === false) continue;
      const view = viewsOf(tc).find((v) => v.isActive !== false && viewHolds(v, target));
      if (!view) continue;
      current = tc;
      children = view.children ?? [];
      continue descend;
    }
    return current;
  }
}

// [first, last] rendered nodes for hostless controllers: own nodes (v1: own view), else the template controller's views
function nodeBounds(c: Controller): [Node, Node] | null {
  if (c.nodes?.firstChild) return [c.nodes.firstChild, c.nodes.lastChild];
  if (c.behavior) {
    // what a layout projects leaves its view and stands in the slots
    const slotted: any[] = [...document.querySelectorAll('*')].filter((el: any) => el.auAssignedSlot?.ownerView?.children.includes(c.view));
    const nodes = slotted.length ? slotted : (c.view ? [c.view] : (c.container?.viewSlot?.children ?? [])).flatMap((view: any) => (view.firstChild ? [view.firstChild, view.lastChild] : []));
    return nodes.length ? [nodes[0], nodes.at(-1)] : null;
  }
  const views = viewsOf(c).filter((view) => view.nodes?.firstChild);
  if (views.length) return [views[0].nodes.firstChild, views[views.length - 1].nodes.lastChild];
  return null;
}

// Controller rect: the host element (Aurelia 1: its element container's element), else a Range over its rendered nodes (containerless)
export function controllerRect(c: Controller): DOMRect | null {
  if (hasElementHost(c)) return c.host.getBoundingClientRect();
  const el = c.behavior && c.container?.element;
  // the page of a layout left its view for the slots; the element it was created on, router-view, holds the layout too
  const bounds = !isElement(el) || c.view?.firstChild?.isConnected === false ? nodeBounds(c) : null;
  if (isElement(el) && !bounds?.[0].isConnected) return el.getBoundingClientRect();
  const range = document.createRange();
  const anchor = c.location ?? c.host;
  if (bounds) {
    range.setStartBefore(bounds[0]);
    range.setEndAfter(bounds[1]);
  } else if (anchor) {
    range.selectNode(anchor);
  } else {
    return null;
  }
  return range.getBoundingClientRect();
}

/** Open modal dialogs; none on a page without popovers, where the host cannot be raised above them anyway */
export const openModals = (host: HTMLElement, doc: Document): Element[] => ('showPopover' in host ? [...doc.querySelectorAll('dialog:modal')] : []);

/** Shows the host last in the top layer, so it paints above every open modal dialog */
export function raise(host: HTMLElement): void {
  if (!('showPopover' in host)) return;
  host.popover = 'manual';
  host.hidePopover();
  host.showPopover();
}

/** Fills the host with a closed shadow root that holds only the styles, out of reach of the page's own ones */
export function closedRoot(host: HTMLElement, css: string): ShadowRoot {
  host.setAttribute('aria-hidden', 'true');
  const root = host.attachShadow({ mode: 'closed' });
  const style = host.ownerDocument.createElement('style');
  style.textContent = css;
  root.append(style);
  return root;
}

export function createOverlay({ getController, getStoredController = getController, parentOf = (c) => c.parent ?? null, getInstanceId, emit, v1Placed = () => () => undefined }: OverlayDeps) {
  const v1Hosts = new WeakMap<Controller, Element>();
  let host: HTMLElement | null = null;
  let root: ShadowRoot | null = null;
  let box: HTMLElement;
  let label: HTMLElement;
  let catcher: HTMLElement | null = null;
  let current: Controller | null = null;
  let frame = 0;
  let listening = false;
  let picked: string | null = null;
  let hovered: string | null | undefined;
  let lastStart: Element | undefined;
  let lastHit: { controller: Controller; id: string } | null = null;

  function v1Id(el: Element, controller: Controller = (el as any).au.controller): string {
    v1Hosts.set(controller, el);
    return getInstanceId(controller);
  }

  // aurelia-templating keeps the element (a comment anchor when containerless) on the element container
  function v1Element(c: Controller): Element | null {
    const el = v1Hosts.get(c) ?? c.container?.element;
    return isElement(el) ? el : null;
  }

  function hostOf(c: Controller): Node | null {
    const v1 = v1Element(c);
    if (v1) return v1;
    if (hasElementHost(c)) return c.host;
    const bounds = nodeBounds(c);
    for (let node: Node | null = bounds?.[0] ?? null; node; node = node.nextSibling) {
      if (isElement(node)) return node;
      if (node === bounds![1]) break;
    }
    return c.location ?? c.host ?? c.container?.element ?? null;
  }

  // A v1 app root renders into the element the app started on, which holds it as `aurelia.root`
  function v1RootHost(c: Controller): Element | null {
    const el = c.view?.firstChild?.parentElement;
    return el?.aurelia?.root === c ? el : null;
  }

  function rectOf(c: Controller): DOMRect | null {
    return v1Hosts.get(c)?.getBoundingClientRect() ?? controllerRect(c);
  }

  function targetOf(c: Controller): Target | null {
    if (isElement(c)) return { rect: c.getBoundingClientRect(), name: elementLabel(c), containerless: false };
    const rect = rectOf(c);
    if (!rect) return null;
    if (c.behavior) {
      const name = componentName(c) || (v1Element(c)?.tagName.toLowerCase() ?? '');
      return { rect, name: c.behavior.attributeName && !c.behavior.elementName ? `${name} (attr)` : name, containerless: isV1Containerless(c) };
    }
    const name = String(c.definition?.name ?? '');
    return { rect, name: isAttribute(c) ? `${name} (attr)` : name, containerless: !!c.definition?.containerless };
  }

  function ensureHost(): void {
    if (host) return;
    host = document.createElement('au-devtools-overlay');
    root = closedRoot(host, PICKER_CSS);
    box = document.createElement('div');
    box.className = 'box';
    label = document.createElement('div');
    label.className = 'label';
    root.append(box, label);
  }

  function mount(parent: Element): void {
    if (host!.parentNode !== parent) parent.appendChild(host!);
    raise(host!);
  }

  // Everything outside a modal dialog is inert, popovers too, so the catcher only gets events inside the top dialog.
  // Document order is not opening order: the hit test tells which dialog takes input
  function place(): void {
    if (catcher) {
      for (const modal of openModals(host!, document)) {
        mount(modal);
        if (document.elementFromPoint(0, 0) === host) return;
      }
    }
    mount(document.documentElement);
  }

  // A dialog opened over the catcher, or was removed together with the host
  const onPointer = (event: Event) => {
    if (event.target !== host) place();
  };

  function setHostStyle(r: { left: number; top: number; width: number; height: number } | null): void {
    const geometry = r ? `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;display:block` : 'display:none';
    host!.setAttribute('style', `all:initial;position:fixed;pointer-events:none;z-index:2147483647;${geometry}`);
  }

  function placeLabel(rect: DOMRect, name: string, tag: string): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let pin: keyof typeof ARROWS | null = null;
    if (rect.bottom < 0) pin = 'top';
    else if (rect.top > vh) pin = 'bottom';
    else if (rect.right < 0) pin = 'left';
    else if (rect.left > vw) pin = 'right';
    const zero = rect.width === 0 && rect.height === 0;

    const nameEl = document.createElement('span');
    nameEl.className = 'name';
    nameEl.textContent = pin ? `${ARROWS[pin]} ${name}` : name;
    const sizeEl = document.createElement('span');
    sizeEl.className = 'size';
    sizeEl.textContent = zero ? '· not rendered' : `${round(rect.width)} × ${round(rect.height)}`;
    const tagEl = document.createElement('span');
    tagEl.className = 'tag';
    tagEl.textContent = tag;
    label.replaceChildren(nameEl, ' ', sizeEl, ' ', tagEl);
    label.className = pin ? `label pin-${pin}` : 'label';

    const width = label.getBoundingClientRect().width;
    const clampX = (x: number) => maxOf(0, minOf(x, vw - width));
    const clampY = (y: number) => maxOf(0, minOf(y, vh - LABEL_HEIGHT));
    let left = clampX(rect.left - BOX_PADDING);
    const above = rect.top - BOX_PADDING - LABEL_HEIGHT;
    let top = above >= 0 ? above : rect.top;
    if (zero) left = top = 0;
    else if (pin === 'top') top = 0;
    else if (pin === 'bottom') top = vh - LABEL_HEIGHT;
    else if (pin === 'left') (left = 0), (top = clampY(rect.top));
    else if (pin === 'right') (left = clampX(vw)), (top = clampY(rect.top));
    else top = clampY(top);
    label.style.left = `${left}px`;
    label.style.top = `${top}px`;
    box.hidden = zero || !!pin;
  }

  function show(c: Controller | null): boolean {
    const target = c ? targetOf(c) : null;
    if (!target) {
      hide();
      return false;
    }
    ensureHost();
    if (!host!.isConnected || (!catcher && c !== current)) place();
    current = c;
    const { rect, name, containerless } = target;
    setHostStyle(rect);
    if (isElement(c)) {
      delete host!.dataset.component;
      host!.dataset.element = name;
    } else {
      delete host!.dataset.element;
      host!.dataset.component = name.replace(/ \(attr\)$/, '');
    }
    label.hidden = false;
    placeLabel(rect, name, containerless ? 'no host element' : '');
    listen(true);
    return true;
  }

  function hide(): void {
    current = null;
    listen(false);
    if (!host) return;
    delete host.dataset.component;
    delete host.dataset.element;
    if (!catcher) return setHostStyle(null);
    setHostStyle({ left: 0, top: 0, width: 0, height: 0 });
    box.hidden = label.hidden = true;
  }

  const reposition = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      if (current) show(current);
    });
  };

  function listen(on: boolean): void {
    if (on === listening) return;
    listening = on;
    if (on) {
      addListener(window, 'scroll', reposition, { capture: true, passive: true });
      addListener(window, 'resize', reposition);
    } else {
      window.removeEventListener('scroll', reposition, { capture: true });
      window.removeEventListener('resize', reposition);
    }
  }

  function highlight(req: HighlightRequest): boolean {
    try {
      return show(req?.componentId ? getController(req.componentId) : null);
    } catch {
      hide();
      return false;
    }
  }

  /** The element a property row holds; anything else, or a node no longer on the page, clears the overlay */
  function highlightElement(node: unknown): boolean {
    return show(isElement(node) && node.isConnected ? node : null);
  }

  // Nearest component: own $au refs (element first), v1 el.au.controller, then parentNode / shadow host
  function nearest(start: Node): { controller: Controller; id: string } | null {
    const placed = v1Placed();
    for (let node: any = start; node && node !== document; node = node.parentNode ?? null) {
      if (node instanceof ShadowRoot) node = node.host;
      const refs = node.$au;
      if (refs) {
        const found = hostedV2(node) ?? valuesOf(refs).find((ref: any) => ref && typeof ref === 'object' && 'vmKind' in ref);
        if (found) {
          const inner = innermostTemplateController(found, start);
          return { controller: inner, id: getInstanceId(inner) };
        }
      }
      // a v1 app root has no `au` on its host, only host.aurelia.root
      const v1 = node.au?.controller ?? (node.aurelia?.root?.behavior && node.aurelia.root);
      if (v1) return { controller: v1, id: v1Id(node, v1) };
      const hostless = placed(node);
      if (hostless) return { controller: hostless, id: getInstanceId(hostless) };
    }
    return null;
  }

  function controllerAt(x: number, y: number): { controller: Controller; id: string } | null {
    const start = document.elementsFromPoint(x, y).find((element) => element !== host);
    return start ? nearest(start) : null;
  }

  const onMove = (event: MouseEvent) => {
    const start = document.elementsFromPoint(event.clientX, event.clientY).find((element) => element !== host);
    if (start !== lastStart) {
      lastStart = start;
      lastHit = start ? nearest(start) : null;
    }
    const hit = lastHit;
    if (hit) show(hit.controller);
    else if (current) hide();
    const id = hit?.id ?? null;
    if (id === hovered) return;
    hovered = id;
    emit('picker-hover', { componentId: id });
  };

  const stop = (event: Event) => event.stopPropagation();
  const stopDown = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const onClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const hit = controllerAt(event.clientX, event.clientY);
    if (!hit) return;
    picked = hit.id;
    stopPicker();
    emit('picked', { componentId: hit.id, shift: event.shiftKey });
  };

  const scrolls = (el: Element, vertical: boolean) => {
    const prop = vertical ? 'overflowY' : 'overflowX';
    if (el === document.body && getComputedStyle(document.documentElement)[prop] === 'visible') return false;
    const overflow = getComputedStyle(el)[prop];
    return /auto|scroll|overlay/.test(overflow) && (vertical ? el.scrollHeight > el.clientHeight : el.scrollWidth > el.clientWidth);
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const vertical = event.deltaY !== 0;
    let el: Element | null | undefined = document.elementsFromPoint(event.clientX, event.clientY).find((element) => element !== host);
    while (el && el !== document.documentElement && !scrolls(el, vertical)) {
      el = el.parentElement ?? ((el.getRootNode() as ShadowRoot).host || null);
    }
    (el && el !== document.documentElement ? el : window).scrollBy(event.deltaX, event.deltaY);
  };

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    stopPicker();
    emit('picker-cancelled', {});
  };

  function startPicker(): boolean {
    if (catcher) return true;
    hovered = lastStart = undefined;
    ensureHost();
    if (!current) setHostStyle({ left: 0, top: 0, width: 0, height: 0 });
    box.hidden = true;
    label.hidden = !current;
    catcher = document.createElement('div');
    catcher.className = 'catcher';
    addListener(catcher, 'mousemove', onMove);
    addListener(catcher, 'click', onClick);
    for (const type of ['pointerdown', 'pointerup', 'mouseup']) addListener(catcher, type, stop);
    addListener(catcher, 'mousedown', stopDown);
    addListener(catcher, 'wheel', onWheel, { passive: false });
    root!.appendChild(catcher);
    addListener(window, 'keydown', onKeydown, true);
    for (const type of ['pointermove', 'pointerover']) addListener(window, type, onPointer, true);
    place();
    return true;
  }

  function stopPicker(): void {
    if (!catcher) return;
    catcher.remove();
    catcher = null;
    window.removeEventListener('keydown', onKeydown, true);
    for (const type of ['pointermove', 'pointerover']) window.removeEventListener(type, onPointer, true);
    place();
    lastStart = undefined;
    lastHit = null;
    hide();
  }

  return {
    highlight,
    highlightElement,
    startPicker,
    stopPicker,
    getPickedComponentId(): string | null {
      const id = picked;
      picked = null;
      return id;
    },
    getComponentHost(id: string): Node | null {
      const c = getController(id);
      return c ? hostOf(c) : null;
    },
    /** The component's own host element; null for a containerless one, which only has rendered nodes */
    getHostElement(id: string): Element | null {
      const c = getController(id);
      return c ? v1Element(c) ?? v1RootHost(c) ?? (hasElementHost(c) ? c.host : null) : null;
    },
    scrollIntoView(id: string): boolean | { error: 'gone' } {
      const c = getController(id);
      if (!c) return { error: 'gone' };
      const node = hostOf(c);
      if (!isElement(node)) return false;
      if (!node.isConnected) return { error: 'gone' };
      const instant = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      node.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
      return true;
    },
    /** v1 controllers have no parent, so they never find one */
    getConnectedAncestor(id: string): Node | null | { error: 'gone' } {
      const c = getStoredController(id);
      if (!c) return { error: 'gone' };
      for (let parent = parentOf(c); parent; parent = parentOf(parent)) {
        if (!isCustomElement(parent) && !parent.behavior?.elementName) continue;
        const node = hostOf(parent);
        if (isElement(node) && node.isConnected) return node;
      }
      return null;
    },
    getComponentType(id: string): Function | null {
      const c = getController(id);
      if (!c) return null;
      if (c.behavior) return v1ComponentType(c);
      return isFunction(c.definition?.Type) ? c.definition.Type : null;
    },
    v1Id,
    nearest,
    /** Each iframe's resolved src and the component that renders it, so the panel can place frame rows */
    frameHosts(): Array<{ src: string; ownerId: string | null }> {
      return [...document.querySelectorAll('iframe')].map((frame) => ({ src: frame.src, ownerId: nearest(frame)?.id ?? null }));
    },
    onTreeChanged(): void {
      lastStart = undefined;
      lastHit = null;
    },
    /** Test seam: the closed shadow root is otherwise unreachable. */
    root: () => root,
  };
}
