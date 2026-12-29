import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import { controllerRect, createOverlay, type Overlay } from '@/hook/overlay';
import { install } from '@/hook/install';

type Fake = Record<string, any>;

const rect = (x: number, y: number, width: number, height: number) =>
  ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height, toJSON() {} }) as DOMRect;

function stubRect(node: Element, r: DOMRect) {
  (node as any).getBoundingClientRect = () => r;
}

let registry: Map<string, Fake>;
let ids: WeakMap<object, string>;
let next: number;
const getInstanceId = (c: object) => {
  if (!ids.has(c)) {
    ids.set(c, `aui-${++next}`);
    registry.set(ids.get(c)!, c);
  }
  return ids.get(c)!;
};
const getController = (id: string) => registry.get(id) ?? null;

function ce(name: string, opts: Fake = {}): Fake {
  const host = opts.host === undefined ? document.createElement(name) : opts.host;
  const c: Fake = {
    vmKind: 'customElement',
    definition: { name, containerless: !!opts.containerless, isTemplateController: false, Type: opts.Type ?? class {} },
    viewModel: {},
    host,
    nodes: opts.nodes ?? null,
    location: opts.location ?? null,
    isActive: true,
  };
  if (host && host.nodeType === 1) {
    host.$au = { 'au:resource:custom-element': c };
    document.body.appendChild(host);
  }
  return c;
}

function ca(name: string, host: Element, isTemplateController = false): Fake {
  const c: Fake = {
    vmKind: 'customAttribute',
    definition: { name, isTemplateController, Type: class {} },
    viewModel: {},
    host,
    isActive: true,
  };
  (host as any).$au = { ...((host as any).$au ?? {}), [`au:resource:custom-attribute:${name}`]: c };
  return c;
}

function containerless(name: string, children: Node[]): Fake {
  const location = document.createComment('au-end');
  const start = document.createComment('au-start');
  document.body.append(start, ...children, location);
  const nodes = { firstChild: children[0] ?? null, lastChild: children[children.length - 1] ?? null };
  return ce(name, { host: location, location, nodes, containerless: true });
}

const overlayHost = () => document.querySelector('au-devtools-overlay') as HTMLElement | null;

describe('hook overlay', () => {
  let overlay: Overlay;
  let emit: ReturnType<typeof mock>;
  let rafQueue: FrameRequestCallback[];
  let rangeRect: DOMRect;

  beforeEach(() => {
    registry = new Map();
    ids = new WeakMap();
    next = 0;
    document.body.innerHTML = '';
    document.querySelectorAll('au-devtools-overlay').forEach((n) => n.remove());
    rafQueue = [];
    spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => (rafQueue.push(cb), rafQueue.length));
    rangeRect = rect(10, 20, 30, 40);
    spyOn(Range.prototype, 'getBoundingClientRect').mockImplementation(() => rangeRect);
    emit = mock();
    overlay = createOverlay({ getController, getInstanceId, emit });
  });

  afterEach(() => {
    overlay.stopPicker();
    overlay.highlight({ componentId: null });
    mock.restore();
    // a restored spy stays on document as an own property, and the leak check patches the owner of the method
    delete (document as any).addEventListener;
  });

  const style = () => overlayHost()!.style;
  const box = () => [style().left, style().top, style().width, style().height];
  const label = () => overlay.root()!.querySelector('.label')!.textContent!.replace(/\s+/g, ' ').trim();
  const boxShown = () => !(overlay.root()!.querySelector('.box') as HTMLElement).hidden;

  it('draws on a host that assistive technology and the page cannot see into', () => {
    overlay.highlight({ componentId: getInstanceId(ce('user-card')) });
    expect(overlayHost()!.getAttribute('aria-hidden')).toBe('true');
    expect(overlayHost()!.shadowRoot === null).toBe(true);
    expect([...overlay.root()!.children].map((el) => el.className || el.localName)).toEqual(['style', 'box', 'label']);
  });

  describe('rects', () => {
    it('uses the host rect for a custom element', () => {
      const c = ce('user-card');
      stubRect(c.host, rect(1, 2, 240, 96));
      expect(overlay.highlight({ componentId: getInstanceId(c) })).toBe(true);
      expect(box()).toEqual(['1px', '2px', '240px', '96px']);
    });

    it('spans controller.nodes with a Range for a containerless element', () => {
      const a = document.createElement('p');
      const b = document.createElement('p');
      const c = containerless('plain-note', [a, b]);
      const setStart = spyOn(Range.prototype, 'setStartBefore');
      const setEnd = spyOn(Range.prototype, 'setEndAfter');
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(setStart).toHaveBeenCalledWith(a);
      expect(setEnd).toHaveBeenCalledWith(b);
      expect(box()).toEqual(['10px', '20px', '30px', '40px']);
    });

    it('falls back to the location comment when nodes is empty', () => {
      const c = containerless('empty-note', []);
      const select = spyOn(Range.prototype, 'selectNode');
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(select).toHaveBeenCalledWith(c.location);
    });

    it('uses the host rect of a custom attribute and labels it (attr)', () => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      stubRect(host, rect(3, 4, 50, 60));
      const attr = ca('tooltip', host);
      overlay.highlight({ componentId: getInstanceId(attr) });
      expect(box()).toEqual(['3px', '4px', '50px', '60px']);
      expect(label()).toContain('tooltip (attr)');
    });

    it('spans the views of a template controller', () => {
      const first = document.createElement('li');
      const last = document.createElement('li');
      const host = document.createComment('au-end');
      document.body.append(first, last, host);
      const tc: Fake = { vmKind: 'customAttribute', definition: { name: 'repeat', isTemplateController: true }, host, isActive: true };
      tc.viewModel = { views: [{ vmKind: 'synthetic', nodes: { firstChild: first, lastChild: first } }, { vmKind: 'synthetic', nodes: { firstChild: last, lastChild: last } }] };
      const setStart = spyOn(Range.prototype, 'setStartBefore');
      const setEnd = spyOn(Range.prototype, 'setEndAfter');
      overlay.highlight({ componentId: getInstanceId(tc) });
      expect(setStart).toHaveBeenCalledWith(first);
      expect(setEnd).toHaveBeenCalledWith(last);
      expect(label()).toContain('repeat');
    });
  });

  describe('host and type lookup', () => {
    it('returns the host element of a custom element', () => {
      const c = ce('user-card');
      expect(overlay.getComponentHost(getInstanceId(c))).toBe(c.host);
    });

    it('returns the first element in nodes for a containerless element', () => {
      const text = document.createTextNode('hi');
      const p = document.createElement('p');
      const c = containerless('plain-note', [text, p]);
      expect(overlay.getComponentHost(getInstanceId(c))).toBe(p);
    });

    it('falls back to the location comment', () => {
      const c = containerless('empty-note', []);
      expect(overlay.getComponentHost(getInstanceId(c))).toBe(c.location);
    });

    it('answers the own host element only, never the first element of a containerless one', () => {
      const c = ce('user-card');
      const p = document.createElement('p');
      const note = containerless('plain-note', [p]);
      const v1Anchor = document.createComment('anchor');
      const v1p = document.createElement('p');
      document.body.append(v1p, v1Anchor);
      const v1Note = { behavior: { elementName: 'plain-note' }, instruction: {}, container: { element: v1Anchor }, viewModel: {}, view: { firstChild: v1p, lastChild: v1p, controllers: [] } };
      expect(overlay.getHostElement(getInstanceId(c))?.localName).toBe('user-card');
      const v1Root: any = { behavior: { elementName: 'app' }, viewModel: {}, view: { firstChild: document.createElement('span'), controllers: [] } };
      const started = document.createElement('main');
      started.append(v1Root.view.firstChild);
      (started as any).aurelia = { root: v1Root };
      expect(overlay.getHostElement(getInstanceId(v1Root))?.localName).toBe('main');
      expect([overlay.getHostElement(getInstanceId(note)), overlay.getHostElement(getInstanceId(v1Note)), overlay.getHostElement('aui-99999')]).toEqual([null, null, null]);
    });

    it('returns null for an unknown id', () => {
      expect(overlay.getComponentHost('aui-99999')).toBeNull();
      expect(overlay.getComponentType('aui-99999')).toBeNull();
    });

    it('scrolls the host, or the first rendered element of a containerless element, into view', () => {
      const c = ce('user-card');
      const text = document.createTextNode('hi');
      const p = document.createElement('p');
      const plain = containerless('plain-note', [text, p]);
      const hostScroll = mock();
      const firstScroll = mock();
      (c.host as any).scrollIntoView = hostScroll;
      (p as any).scrollIntoView = firstScroll;
      expect(overlay.scrollIntoView(getInstanceId(c))).toBe(true);
      expect(overlay.scrollIntoView(getInstanceId(plain))).toBe(true);
      expect(hostScroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      expect(firstScroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    });

    it('cannot scroll to a component with no rendered element or an unknown id', () => {
      expect(overlay.scrollIntoView(getInstanceId(containerless('empty-note', [])))).toBe(false);
      expect(overlay.scrollIntoView('aui-99999')).toEqual({ error: 'gone' });
    });

    it('reports a component whose host left the page as gone', () => {
      const c = ce('toggled-panel');
      (c.host as Element).remove();
      const scroll = mock();
      (c.host as any).scrollIntoView = scroll;
      expect(overlay.scrollIntoView(getInstanceId(c))).toEqual({ error: 'gone' });
      expect(scroll).not.toHaveBeenCalled();
    });

    it('finds the host of the nearest ancestor element still on the page', () => {
      const shell = ce('page-shell');
      const attr = ca('tooltip', shell.host);
      const view = { vmKind: 'synthetic', nodes: { firstChild: null, lastChild: null }, parent: attr };
      attr.parent = shell;
      const lost = ce('lost-card');
      lost.parent = view;
      lost.host.remove();
      const panel = ce('toggled-panel');
      panel.parent = lost;
      panel.host.remove();
      panel.isActive = false;
      expect((overlay.getConnectedAncestor(getInstanceId(panel)) as Element).localName).toBe('page-shell');
    });

    it('walks the parents the hook remembered for an unbound controller', () => {
      const shell = ce('page-shell');
      const panel = ce('toggled-panel');
      panel.host.remove();
      const remembered = new Map([[panel, shell]]);
      const withMemory = createOverlay({ getController, getInstanceId, emit, parentOf: (c) => c.parent ?? remembered.get(c) ?? null });
      expect((withMemory.getConnectedAncestor(getInstanceId(panel)) as Element).localName).toBe('page-shell');
      expect(overlay.getConnectedAncestor(getInstanceId(panel))).toBeNull();
    });

    it('reports no ancestor when none is on the page, and gone for an unknown id', () => {
      const orphan = ce('orphan-card');
      orphan.host.remove();
      expect(overlay.getConnectedAncestor(getInstanceId(orphan))).toBeNull();
      const v1 = { behavior: { elementName: 'v1-card' }, viewModel: {}, view: {} };
      expect(overlay.getConnectedAncestor(getInstanceId(v1))).toBeNull();
      expect(overlay.getConnectedAncestor('aui-99999')).toEqual({ error: 'gone' });
    });

    it('returns definition.Type', () => {
      const Type = class UserCard {};
      const c = ce('user-card', { Type });
      expect(overlay.getComponentType(getInstanceId(c))).toBe(Type);
    });
  });

  describe('Aurelia 1', () => {
    function v1(tag = 'v1-card') {
      const el = document.createElement(tag);
      const controller = { behavior: { elementName: tag }, viewModel: {}, view: {} };
      (el as any).au = { controller };
      document.body.appendChild(el);
      return { el, controller };
    }

    it('ids, measures and resolves a v1 custom element', () => {
      const { el, controller } = v1();
      const id = overlay.v1Id(el);
      expect(id).toBe(getInstanceId(controller));
      stubRect(el, rect(5, 6, 70, 80));
      overlay.highlight({ componentId: id });
      expect(box()).toEqual(['5px', '6px', '70px', '80px']);
      expect(label()).toContain('v1-card');
      expect(overlay.getComponentHost(id)).toBe(el);
      expect(overlay.getComponentType(id)).toBeNull();
    });

    it('knows the class of a component whose id came from the tree', () => {
      const { controller } = v1();
      class Card {}
      controller.viewModel = new Card();
      expect(overlay.getComponentType(getInstanceId(controller))).toBe(Card);
    });

    it('lists each iframe with its resolved src and the v1 component that renders it', () => {
      const { el, controller } = v1();
      const inside = document.createElement('iframe');
      inside.src = '/embedded';
      el.appendChild(inside);
      const outside = document.createElement('iframe');
      outside.src = 'http://localhost:4174/';
      document.body.appendChild(outside);
      expect(overlay.frameHosts()).toEqual([
        { src: new URL('/embedded', location.href).href, ownerId: getInstanceId(controller) },
        { src: 'http://localhost:4174/', ownerId: null },
      ]);
    });

    it('finds the v1 app root for an element of its view, whose host has no au', () => {
      const host = document.createElement('main');
      const heading = document.createElement('h1');
      host.appendChild(heading);
      document.body.appendChild(host);
      const root = { behavior: {}, viewModel: {}, view: {} };
      (host as any).aurelia = { root };
      expect(overlay.nearest(heading)).toEqual({ controller: root, id: getInstanceId(root) });
    });

    it('returns the class of a v1 component', () => {
      class Counter {}
      const { el, controller } = v1('v1-counter');
      (controller.behavior as any).target = Counter;
      expect(overlay.getComponentType(overlay.v1Id(el)!)).toBe(Counter);
    });

    it('spans the view of a v1 containerless element, tags it, and reveals its first element', () => {
      const anchor = document.createComment('anchor');
      const text = document.createTextNode('x');
      const p = document.createElement('p');
      document.body.append(text, p, anchor);
      const c = { behavior: { elementName: 'plain-note' }, instruction: {}, container: { element: anchor }, viewModel: {}, view: { firstChild: text, lastChild: p, controllers: [] } };
      const setStart = spyOn(Range.prototype, 'setStartBefore');
      const setEnd = spyOn(Range.prototype, 'setEndAfter');
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(setStart).toHaveBeenCalledWith(text);
      expect(setEnd).toHaveBeenCalledWith(p);
      expect(box()).toEqual(['10px', '20px', '30px', '40px']);
      expect(label()).toContain('plain-note');
      expect(label()).toContain('no host element');
      expect(overlay.getComponentHost(getInstanceId(c))).toBe(p);
    });

    it('gives the page of a layout the box of its nodes in the slots, not the one of router-view', () => {
      const [routerView, section] = ['router-view', 'section'].map((tag) => document.createElement(tag));
      routerView.append(section);
      document.body.append(routerView);
      stubRect(routerView, rect(0, 0, 800, 600));
      const view: any = { firstChild: document.createTextNode(''), controllers: [], children: [] };
      const page = { behavior: { elementName: 'home-page' }, container: { element: routerView }, viewModel: {}, view };
      expect(controllerRect(page)!.width).toBe(800);
      (section as any).auAssignedSlot = { ownerView: { children: [view] } };
      const setStart = spyOn(Range.prototype, 'setStartBefore');
      controllerRect(page);
      expect(setStart).toHaveBeenCalledWith(section);
      view.firstChild = section;
      expect(controllerRect(page)!.width).toBe(800);
    });

    it('spans the views of a v1 template controller', () => {
      const anchor = document.createComment('anchor');
      const first = document.createElement('user-card');
      const last = document.createElement('user-card');
      document.body.append(first, last, anchor);
      const viewOf = (node: Node) => ({ firstChild: node, lastChild: node, controllers: [] });
      const c = { behavior: { attributeName: 'repeat', liftsContent: true }, instruction: {}, container: { element: anchor, viewSlot: { children: [viewOf(first), viewOf(last)] } }, viewModel: {}, view: null };
      const setStart = spyOn(Range.prototype, 'setStartBefore');
      const setEnd = spyOn(Range.prototype, 'setEndAfter');
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(setStart).toHaveBeenCalledWith(first);
      expect(setEnd).toHaveBeenCalledWith(last);
      expect(box()).toEqual(['10px', '20px', '30px', '40px']);
    });

    it('draws no outline for a v1 template controller without a view', () => {
      const anchor = document.createComment('anchor');
      document.body.append(anchor);
      const c = { behavior: { attributeName: 'if', liftsContent: true }, instruction: {}, container: { element: anchor, viewSlot: { children: [] } }, viewModel: {}, view: null };
      expect(controllerRect(c)).toBeNull();
    });

    it('outlines the element a v1 controller was created on, labelling attributes (attr)', () => {
      const el = document.createElement('div');
      document.body.appendChild(el);
      stubRect(el, rect(1, 2, 3, 4));
      const c = { behavior: { attributeName: 'highlight' }, instruction: {}, container: { element: el }, viewModel: {}, view: null };
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(box()).toEqual(['1px', '2px', '3px', '4px']);
      expect(label()).toContain('highlight (attr)');
      expect(overlay.getComponentHost(getInstanceId(c))).toBe(el);
    });

    it('resolves a v1 tree row id before any pick', () => {
      const app = document.createElement('div');
      (app as any).aurelia = { root: {} };
      document.body.appendChild(app);
      const el = document.createElement('v1-card');
      (el as any).au = { controller: { behavior: { elementName: 'v1-card', properties: [] }, viewModel: { a: 1 }, view: {} } };
      app.appendChild(el);
      const hooks = install(undefined as any).hooks as any;
      const tree = hooks.getComponentTreeV2();
      const id = tree.apps[0].componentId;
      expect(tree.version).toBe(1);
      expect(hooks.getComponentHost(id)).toBe(el);
    });

    it('says whether Shift was held on the pick, and keeps the click from the page', () => {
      const { el, controller } = v1();
      (document as any).elementsFromPoint = () => [el];
      const pageClick = mock();
      document.addEventListener('click', pageClick);
      for (const shiftKey of [true, false]) {
        overlay.startPicker();
        const click = new MouseEvent('click', { clientX: 1, clientY: 1, shiftKey, bubbles: true, cancelable: true, composed: true });
        overlay.root()!.querySelector('.catcher')!.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
        expect(emit).toHaveBeenLastCalledWith('picked', { componentId: getInstanceId(controller), shift: shiftKey });
      }
      document.removeEventListener('click', pageClick);
      expect(pageClick).not.toHaveBeenCalled();
    });

    it('picks the nearest v1 element', () => {
      const { el, controller } = v1();
      const span = document.createElement('span');
      el.appendChild(span);
      (document as any).elementsFromPoint = () => [span];
      overlay.startPicker();
      const catcher = overlay.root()!.querySelector('.catcher')!;
      catcher.dispatchEvent(new MouseEvent('mousemove', { clientX: 1, clientY: 1 }));
      catcher.dispatchEvent(new MouseEvent('click', { clientX: 1, clientY: 1 }));
      expect(emit).toHaveBeenCalledWith('picked', { componentId: getInstanceId(controller), shift: false });
    });
  });

  describe('rendering', () => {
    it('keeps one closed host and leaves the page alone', () => {
      const a = ce('a-card');
      const b = ce('b-card');
      a.host.className = 'x';
      a.host.setAttribute('style', 'color: red');
      const attrs = a.host.attributes.length;
      const headChildren = document.head.children.length;
      overlay.highlight({ componentId: getInstanceId(a) });
      overlay.highlight({ componentId: getInstanceId(b) });
      expect(document.querySelectorAll('au-devtools-overlay')).toHaveLength(1);
      expect(overlayHost()!.shadowRoot).toBeNull();
      expect(document.head.children.length).toBe(headChildren);
      expect(a.host.className).toBe('x');
      expect(a.host.getAttribute('style')).toBe('color: red');
      expect(a.host.attributes.length).toBe(attrs);
    });

    it('styles the host as an inert fixed box', () => {
      const c = ce('a-card');
      stubRect(c.host, rect(1, 1, 10, 10));
      const active = document.activeElement;
      overlay.highlight({ componentId: getInstanceId(c) });
      const host = overlayHost()!;
      expect(host.getAttribute('style')!.replace(/\s/g, '')).toStartWith('all:initial');
      expect(style().position).toBe('fixed');
      expect(style().pointerEvents).toBe('none');
      expect(style().zIndex).toBe('2147483647');
      expect(host.getAttribute('aria-hidden')).toBe('true');
      expect(host.hasAttribute('tabindex')).toBe(false);
      expect(host.dataset.component).toBe('a-card');
      expect(document.activeElement).toBe(active);
    });

    it('labels name and rounded size, and tags a component without a host element', () => {
      const c = ce('user-card');
      stubRect(c.host, rect(0, 50, 239.6, 96.4));
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(label()).toContain('user-card');
      expect(label()).toContain('240 × 96');

      const cl = containerless('plain-note', [document.createElement('p')]);
      overlay.highlight({ componentId: getInstanceId(cl) });
      expect(label()).toContain('no host element');
    });

    it('draws no box for a zero rect and does not scroll', () => {
      const c = ce('ghost');
      stubRect(c.host, rect(0, 0, 0, 0));
      const scrollTo = spyOn(window, 'scrollTo');
      expect(overlay.highlight({ componentId: getInstanceId(c) })).toBe(true);
      expect(boxShown()).toBe(false);
      expect(label()).toBe('ghost · not rendered');
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('pins an off-screen component to the bottom edge with an arrow', () => {
      const c = ce('far-away');
      stubRect(c.host, rect(10, window.innerHeight + 500, 100, 50));
      const scrollIntoView = mock();
      (c.host as any).scrollIntoView = scrollIntoView;
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(boxShown()).toBe(false);
      expect(label()).toContain('↓');
      const labelEl = overlay.root()!.querySelector('.label') as HTMLElement;
      expect(labelEl.classList.contains('pin-bottom')).toBe(true);
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('hides on null or an unknown id and returns false', () => {
      const c = ce('a-card');
      stubRect(c.host, rect(1, 1, 10, 10));
      overlay.highlight({ componentId: getInstanceId(c) });
      expect(overlay.highlight({ componentId: null })).toBe(false);
      expect(style().display).toBe('none');
      expect(overlay.highlight({ componentId: 'aui-99999' })).toBe(false);
      expect(style().display).toBe('none');
    });

    it('ships forced-colors CSS', () => {
      const c = ce('a-card');
      overlay.highlight({ componentId: getInstanceId(c) });
      const css = overlay.root()!.querySelector('style')!.textContent!;
      expect(css).toContain('@media (forced-colors:active)');
      for (const word of ['Highlight', 'Canvas', 'CanvasText']) expect(css).toContain(word);
    });

    it('listens to scroll and resize only while visible, repositioning once per frame', () => {
      const add = spyOn(window, 'addEventListener');
      const remove = spyOn(window, 'removeEventListener');
      const c = ce('a-card');
      stubRect(c.host, rect(1, 1, 10, 10));
      overlay.highlight({ componentId: getInstanceId(c) });
      overlay.highlight({ componentId: getInstanceId(c) });
      const scrollAdds = add.mock.calls.filter(([type]) => type === 'scroll');
      expect(scrollAdds).toHaveLength(1);
      expect(scrollAdds[0][2]).toEqual({ capture: true, passive: true });
      expect(add.mock.calls.filter(([type]) => type === 'resize')).toHaveLength(1);

      stubRect(c.host, rect(5, 5, 10, 10));
      window.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('scroll'));
      expect(rafQueue).toHaveLength(1);
      rafQueue.shift()!(0);
      expect(style().left).toBe('5px');

      overlay.highlight({ componentId: null });
      expect(remove.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(1);
      expect(remove.mock.calls.filter(([type]) => type === 'resize')).toHaveLength(1);
    });
  });

  describe('picker', () => {
    let counter: Fake;
    let link: HTMLAnchorElement;

    beforeEach(() => {
      counter = ce('counter');
      stubRect(counter.host, rect(0, 0, 100, 40));
      link = document.createElement('a');
      counter.host.appendChild(link);
      (document as any).elementsFromPoint = () => [overlayHost(), link];
    });

    const catcher = () => overlay.root()!.querySelector('.catcher') as HTMLElement | null;
    const move = () => catcher()!.dispatchEvent(new MouseEvent('mousemove', { clientX: 5, clientY: 5 }));

    it('adds a catcher inside the shadow root and no document listeners', () => {
      const docAdd = spyOn(document, 'addEventListener');
      expect(overlay.startPicker()).toBe(true);
      expect(catcher()).not.toBeNull();
      expect(document.querySelector('.catcher')).toBeNull();
      expect(docAdd).not.toHaveBeenCalled();
    });

    it('highlights the nearest component under the pointer', () => {
      overlay.startPicker();
      move();
      expect(label()).toContain('counter');
      expect(overlayHost()!.dataset.component).toBe('counter');
    });

    it('walks out of a shadow root to its host component', () => {
      const shadow = counter.host.attachShadow({ mode: 'open' });
      const inner = document.createElement('b');
      shadow.appendChild(inner);
      (document as any).elementsFromPoint = () => [inner];
      overlay.startPicker();
      move();
      expect(overlayHost()!.dataset.component).toBe('counter');
    });

    it('reports the hovered component once per change, and null when the pointer leaves every component', () => {
      overlay.startPicker();
      move();
      move();
      (document as any).elementsFromPoint = () => [document.body];
      move();
      move();
      const id = getInstanceId(counter);
      expect(emit.mock.calls).toEqual([['picker-hover', { componentId: id }], ['picker-hover', { componentId: null }]]);
      overlay.stopPicker();
      overlay.startPicker();
      (document as any).elementsFromPoint = () => [counter.host];
      move();
      expect(emit.mock.calls.at(-1)).toEqual(['picker-hover', { componentId: id }]);
    });

    it('picks the innermost template controller whose view holds the clicked node', () => {
      const view = (nodes: Node[], children: Fake[] = []): Fake => ({ vmKind: 'synthetic', isActive: true, nodes: { firstChild: nodes[0], lastChild: nodes[nodes.length - 1] }, children });
      const tc = (name: string, views: Fake[]): Fake => ({ vmKind: 'customAttribute', definition: { name, isTemplateController: true }, isActive: true, viewModel: { views }, host: document.createComment('au-end') });
      const app = ce('app');
      const section = document.createElement('section');
      const button = document.createElement('button');
      const loading = document.createElement('div');
      const text = document.createElement('span');
      section.append(button, loading);
      loading.append(text);
      app.host.append(document.createElement('p'), section);
      const promise = tc('promise', [view([loading])]);
      const ifTc = tc('if', [view([section], [promise])]);
      app.children = [ifTc];
      const pick = (target: Element) => {
        (document as any).elementsFromPoint = () => [target];
        overlay.startPicker();
        catcher()!.dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5 }));
        return overlay.getPickedComponentId();
      };
      expect(pick(button)).toBe(getInstanceId(ifTc));
      expect(pick(text)).toBe(getInstanceId(promise));
      expect(pick(app.host.firstElementChild!)).toBe(getInstanceId(app));
    });

    it('scans template controller views lazily and once while the pointer stays on the same element', () => {
      let rowReads = 0;
      let scans = 0;
      const view = (nodes: Node[], onRead = () => {}): Fake => {
        const v: Fake = { vmKind: 'synthetic', isActive: true, children: [] };
        Object.defineProperty(v, 'nodes', { get: () => (onRead(), { firstChild: nodes[0], lastChild: nodes[nodes.length - 1] }) });
        return v;
      };
      const tc = (name: string, views: Fake[]): Fake => ({ vmKind: 'customAttribute', definition: { name, isTemplateController: true }, isActive: true, viewModel: { views }, host: document.createComment('au-end') });
      const app = ce('app');
      const inside = document.createElement('section');
      const other = document.createElement('p');
      app.host.append(inside, other);
      const rows = Array.from({ length: 1000 }, () => view([document.createElement('li')], () => rowReads++));
      const children = [tc('if', [view([inside])]), tc('repeat', rows)];
      Object.defineProperty(app, 'children', { get: () => (scans++, children) });
      (document as any).elementsFromPoint = () => [inside];
      overlay.startPicker();
      for (let i = 0; i < 100; i++) move();
      expect([scans, rowReads]).toEqual([1, 0]);
      expect(overlayHost()!.dataset.component).toBe('if');
      (document as any).elementsFromPoint = () => [other];
      move();
      expect(scans).toBe(2);
      overlay.onTreeChanged();
      move();
      expect(scans).toBe(3);
      expect(emit.mock.calls.at(-1)).toEqual(['picker-hover', { componentId: getInstanceId(app) }]);
    });

    it('lets go of the hovered component when the picker stops', () => {
      const picker = createOverlay({ getController: () => null, getInstanceId: () => 'aui-weak', emit });
      let under: Element[] = [];
      (document as any).elementsFromPoint = () => under;
      const hover = () => {
        const el = document.createElement('route-page');
        const c: Fake = { vmKind: 'customElement', definition: { name: 'route-page', Type: class {} }, viewModel: {}, host: el, isActive: true };
        (el as any).$au = { 'au:resource:custom-element': c };
        under = [el];
        picker.startPicker();
        picker.root()!.querySelector('.catcher')!.dispatchEvent(new MouseEvent('mousemove', { clientX: 5, clientY: 5 }));
        under = [];
        return new WeakRef(c);
      };
      const hovered = hover();
      picker.stopPicker();
      Bun.gc(true);
      expect(hovered.deref() === undefined).toBe(true);
    });

    it('click emits picked, stops, and returns the id once', () => {
      overlay.startPicker();
      move();
      catcher()!.dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5 }));
      const id = getInstanceId(counter);
      expect(emit).toHaveBeenCalledWith('picked', { componentId: id, shift: false });
      expect(catcher()).toBeNull();
      expect(overlay.getPickedComponentId()).toBe(id);
      expect(overlay.getPickedComponentId()).toBeNull();
    });

    it('Escape cancels without a pick and removes its key listener', () => {
      const remove = spyOn(window, 'removeEventListener');
      overlay.startPicker();
      move();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(emit.mock.calls.filter(([kind]) => kind !== 'picker-hover')).toEqual([['picker-cancelled', {}]]);
      expect(overlay.getPickedComponentId()).toBeNull();
      expect(catcher()).toBeNull();
      expect(style().display).toBe('none');
      expect(remove.mock.calls.some(([type, , opts]) => type === 'keydown' && opts === true)).toBe(true);
    });

    it('stopPicker removes catcher and box without a pick', () => {
      overlay.startPicker();
      move();
      overlay.stopPicker();
      expect(emit.mock.calls.filter(([kind]) => kind !== 'picker-hover')).toEqual([]);
      expect(catcher()).toBeNull();
      expect(style().display).toBe('none');
    });

    it('keeps the catcher displayed when the pointer leaves every component', () => {
      overlay.startPicker();
      move();
      (document as any).elementsFromPoint = () => [document.body];
      move();
      expect(style().display).not.toBe('none');
      expect(boxShown()).toBe(false);
      expect((overlay.root()!.querySelector('.label') as HTMLElement).hidden).toBe(true);
      const click = new MouseEvent('click', { clientX: 5, clientY: 5, cancelable: true });
      catcher()!.dispatchEvent(click);
      expect(click.defaultPrevented).toBe(true);
      expect(catcher()).not.toBeNull();
      expect(emit.mock.calls.filter(([kind]) => kind !== 'picker-hover')).toEqual([]);
    });

    it('forwards the wheel to window.scrollBy', () => {
      const scrollBy = spyOn(window, 'scrollBy').mockImplementation(() => {});
      overlay.startPicker();
      catcher()!.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 120 }));
      expect(scrollBy).toHaveBeenCalledWith(0, 120);
    });

    it('keeps press events away from bubbling document listeners and still picks', () => {
      const types = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
      const heard: string[] = [];
      const record = (event: Event) => heard.push(event.type);
      for (const type of types) document.addEventListener(type, record);
      try {
        overlay.startPicker();
        for (const type of types) catcher()!.dispatchEvent(new MouseEvent(type, { clientX: 5, clientY: 5, bubbles: true, composed: true }));
      } finally {
        for (const type of types) document.removeEventListener(type, record);
      }
      expect(heard).toEqual([]);
      expect(emit).toHaveBeenCalledWith('picked', { componentId: getInstanceId(counter), shift: false });
    });

    describe('wheel', () => {
      const scroller = (overflow = 'auto') => {
        const div = document.createElement('div');
        div.style.overflowY = overflow;
        Object.defineProperty(div, 'scrollHeight', { value: 500 });
        Object.defineProperty(div, 'clientHeight', { value: 100 });
        div.scrollBy = mock() as any;
        document.body.appendChild(div);
        return div;
      };
      const wheel = () => catcher()!.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 100, cancelable: true }));

      it('scrolls the scrollable ancestor under the pointer, not the window', () => {
        const windowScroll = spyOn(window, 'scrollBy').mockImplementation(() => {});
        const panel = scroller();
        const item = document.createElement('span');
        panel.appendChild(item);
        (document as any).elementsFromPoint = () => [overlayHost(), item];
        overlay.startPicker();
        wheel();
        expect(panel.scrollBy).toHaveBeenCalledWith(0, 100);
        expect(windowScroll).not.toHaveBeenCalled();
      });

      it('crosses a shadow root to reach the scrollable ancestor', () => {
        spyOn(window, 'scrollBy').mockImplementation(() => {});
        const panel = scroller();
        const hostEl = document.createElement('div');
        panel.appendChild(hostEl);
        const inner = document.createElement('b');
        hostEl.attachShadow({ mode: 'open' }).appendChild(inner);
        (document as any).elementsFromPoint = () => [inner];
        overlay.startPicker();
        wheel();
        expect(panel.scrollBy).toHaveBeenCalledWith(0, 100);
      });

      it('scrolls the window when no ancestor can scroll', () => {
        const windowScroll = spyOn(window, 'scrollBy').mockImplementation(() => {});
        const panel = scroller('visible');
        const item = document.createElement('span');
        panel.appendChild(item);
        (document as any).elementsFromPoint = () => [item];
        overlay.startPicker();
        wheel();
        expect(panel.scrollBy).not.toHaveBeenCalled();
        expect(windowScroll).toHaveBeenCalledWith(0, 100);
      });

      describe('body', () => {
        const body = document.body as any;
        beforeEach(() => {
          body.style.overflowY = 'auto';
          Object.defineProperty(body, 'scrollHeight', { value: 500, configurable: true });
          Object.defineProperty(body, 'clientHeight', { value: 100, configurable: true });
          body.scrollBy = mock();
          (document as any).elementsFromPoint = () => [body];
        });
        afterEach(() => {
          body.style.overflowY = '';
          document.documentElement.style.overflowY = '';
          delete body.scrollHeight;
          delete body.clientHeight;
          delete body.scrollBy;
        });

        it('scrolls the window when body hands its overflow to the viewport', () => {
          const windowScroll = spyOn(window, 'scrollBy').mockImplementation(() => {});
          document.documentElement.style.overflowY = 'visible';
          overlay.startPicker();
          wheel();
          expect(body.scrollBy).not.toHaveBeenCalled();
          expect(windowScroll).toHaveBeenCalledWith(0, 100);
        });

        it('scrolls body when html clips and body is the scroller', () => {
          const windowScroll = spyOn(window, 'scrollBy').mockImplementation(() => {});
          document.documentElement.style.overflowY = 'hidden';
          overlay.startPicker();
          wheel();
          expect(body.scrollBy).toHaveBeenCalledWith(0, 100);
          expect(windowScroll).not.toHaveBeenCalled();
        });
      });
    });

    it('cancels mousedown so the focused page element keeps focus', () => {
      overlay.startPicker();
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      catcher()!.dispatchEvent(down);
      expect(down.defaultPrevented).toBe(true);
    });
  });

  describe('over a modal dialog', () => {
    const proto = HTMLElement.prototype as any;
    const events: string[] = [];
    let modals: Element[];
    let inert: Element[];
    let queryAll: typeof document.querySelectorAll;
    let counter: Fake;

    const popovers = () => {
      proto.showPopover = function () { events.push('show'); };
      proto.hidePopover = function () { events.push('hide'); };
    };
    const openDialog = (id: string) => {
      const dialog = document.createElement('dialog');
      dialog.id = id;
      document.body.appendChild(dialog);
      inert = [...modals];
      modals.push(dialog);
      return dialog;
    };
    const parent = () => overlayHost()!.parentElement!.id || overlayHost()!.parentElement!.localName;
    const catcher = () => overlay.root()!.querySelector('.catcher') as HTMLElement | null;
    const pointerMoves = (target: EventTarget) => target.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, composed: true }));

    beforeEach(() => {
      events.length = 0;
      modals = [];
      inert = [];
      popovers();
      queryAll = document.querySelectorAll;
      (document as any).querySelectorAll = (selector: string) => (selector === 'dialog:modal' ? modals.filter((m) => m.isConnected) : queryAll.call(document, selector));
      (document as any).elementFromPoint = () => {
        const parentEl = overlayHost()?.parentElement;
        const open = modals.filter((m) => m.isConnected);
        return parentEl && (open.length ? open.includes(parentEl) && !inert.includes(parentEl) : true) ? overlayHost() : document.body;
      };
      counter = ce('counter');
      stubRect(counter.host, rect(0, 0, 100, 40));
      (document as any).elementsFromPoint = () => [overlayHost(), counter.host];
    });

    afterEach(() => {
      overlay.stopPicker();
      for (const own of ['querySelectorAll', 'elementFromPoint']) delete (document as any)[own];
      for (const own of ['showPopover', 'hidePopover']) delete proto[own];
    });

    it('is a manual popover, shown again only when the highlighted component changes', () => {
      const other = ce('other');
      overlay.highlight({ componentId: getInstanceId(counter) });
      expect((overlayHost() as any).popover ?? overlayHost()!.getAttribute('popover')).toBe('manual');
      expect(events).toEqual(['hide', 'show']);
      overlay.highlight({ componentId: getInstanceId(counter) });
      expect(events).toEqual(['hide', 'show']);
      overlay.highlight({ componentId: getInstanceId(other) });
      expect(events).toEqual(['hide', 'show', 'hide', 'show']);
    });

    it('stays under html while only highlighting', () => {
      openDialog('modal');
      overlay.highlight({ componentId: getInstanceId(counter) });
      expect(parent()).toBe('html');
    });

    it('sits in the dialog while picking and goes back after the pick', () => {
      openDialog('modal');
      overlay.startPicker();
      expect(parent()).toBe('modal');
      catcher()!.dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5 }));
      expect(emit).toHaveBeenCalledWith('picked', { componentId: getInstanceId(counter), shift: false });
      expect(parent()).toBe('html');
    });

    it('takes the dialog that gets input when several are open', () => {
      const first = openDialog('first');
      openDialog('second');
      overlay.startPicker();
      expect(parent()).toBe('second');
      overlay.stopPicker();
      inert = [modals[1]];
      overlay.startPicker();
      expect(parent()).toBe(first.id);
    });

    it('follows a dialog that opens while picking, with the same host and catcher', () => {
      overlay.startPicker();
      const before = catcher()!;
      before.id = 'same';
      expect(parent()).toBe('html');
      const dialog = openDialog('late');
      pointerMoves(dialog);
      expect(parent()).toBe('late');
      expect(catcher()!.id).toBe('same');
      const placed = events.length;
      pointerMoves(overlayHost()!);
      expect(events.length).toBe(placed);
    });

    it('comes back with its catcher when the page removes the dialog', () => {
      const dialog = openDialog('modal');
      overlay.startPicker();
      dialog.remove();
      expect(overlayHost() === null).toBe(true);
      pointerMoves(document.body);
      expect(document.querySelectorAll('au-devtools-overlay').length).toBe(1);
      expect(parent()).toBe('html');
      catcher()!.dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5 }));
      expect(emit).toHaveBeenCalledWith('picked', { componentId: getInstanceId(counter), shift: false });
    });

    it('Escape goes back to html and cancels the key so the dialog stays open', () => {
      openDialog('modal');
      overlay.startPicker();
      const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
      window.dispatchEvent(escape);
      expect(escape.defaultPrevented).toBe(true);
      expect(parent()).toBe('html');
    });

    it('listens to the pointer on the window only while picking', () => {
      overlay.startPicker();
      overlay.stopPicker();
      events.length = 0;
      pointerMoves(document.body);
      expect(events).toEqual([]);
    });

    it('works as before on a page without popovers', () => {
      for (const own of ['showPopover', 'hidePopover']) delete proto[own];
      openDialog('modal');
      expect(overlay.highlight({ componentId: getInstanceId(counter) })).toBe(true);
      overlay.startPicker();
      expect(parent()).toBe('html');
      expect(overlayHost()!.hasAttribute('popover')).toBe(false);
      catcher()!.dispatchEvent(new MouseEvent('click', { clientX: 5, clientY: 5 }));
      expect(emit).toHaveBeenCalledWith('picked', { componentId: getInstanceId(counter), shift: false });
    });
  });

  it('lists each iframe with the v2 component that renders it', () => {
    const c = ce('frame-host');
    const frame = document.createElement('iframe');
    frame.src = 'http://localhost:4173/';
    c.host.appendChild(frame);
    expect(overlay.frameHosts()).toEqual([{ src: 'http://localhost:4173/', ownerId: getInstanceId(c) }]);
  });

  it('the installed hook exposes the overlay methods', () => {
    const hooks = install(undefined as any).hooks as any;
    for (const name of ['highlight', 'startPicker', 'stopPicker', 'getPickedComponentId', 'getComponentHost', 'getComponentType', 'scrollComponentIntoView', 'getFrameHosts']) {
      expect(typeof hooks[name]).toBe('function');
    }
  });
});

describe('element values', () => {
  let hooks: any;
  let lookup: Record<number, any>;
  const host = () => document.querySelector('au-devtools-overlay') as HTMLElement | null;
  const labelText = () => host()?.dataset.element;
  const shown = () => !!host() && !host()!.getAttribute('style')!.includes('display:none');
  const register = (id: number, value: unknown) => (lookup[id] = { expandableValue: value, value: 'x', type: 'node' });

  beforeEach(() => {
    document.body.innerHTML = '';
    document.querySelectorAll('au-devtools-overlay').forEach((n) => n.remove());
    const installed = install(undefined as any);
    hooks = installed.hooks;
    lookup = installed.debugValueLookup;
  });

  afterEach(() => hooks.highlightValue(null));

  it('boxes a connected element by its value id with tag#id, else tag.firstClass, else tag', () => {
    const panel = document.createElement('div');
    panel.id = 'panel';
    panel.className = 'a b';
    stubRect(panel, rect(5, 6, 70, 80));
    document.body.appendChild(panel);
    register(3, panel);
    expect(hooks.highlightValue(3)).toBe(true);
    expect(shown()).toBe(true);
    expect(labelText()).toBe('div#panel');
    expect(host()!.dataset.component).toBeUndefined();
    expect([host()!.style.left, host()!.style.top, host()!.style.width, host()!.style.height]).toEqual(['5px', '6px', '70px', '80px']);

    panel.removeAttribute('id');
    hooks.highlightValue(3);
    expect(labelText()).toBe('div.a');
    panel.removeAttribute('class');
    hooks.highlightValue(3);
    expect(labelText()).toBe('div');
  });

  it('clears the overlay and answers false for a text node, a detached element, an unknown id and null', () => {
    const el = document.createElement('section');
    document.body.appendChild(el);
    const text = document.createTextNode('hi');
    document.body.appendChild(text);
    register(1, el);
    register(2, text);
    register(4, document.createElement('p'));
    for (const id of [2, 4, 99, null]) {
      expect(hooks.highlightValue(1)).toBe(true);
      expect(hooks.highlightValue(id)).toBe(false);
      expect(shown()).toBe(false);
    }
  });

  it('getValueNode returns a connected node, else null', () => {
    const el = document.createElement('section');
    document.body.appendChild(el);
    const text = document.createTextNode('hi');
    document.body.appendChild(text);
    register(1, el);
    register(2, text);
    register(3, document.createElement('p'));
    register(5, { not: 'a node' });
    expect(hooks.getValueNode(1) === el).toBe(true);
    expect(hooks.getValueNode(2) === text).toBe(true);
    expect(hooks.getValueNode(3)).toBeNull();
    expect(hooks.getValueNode(5)).toBeNull();
    expect(hooks.getValueNode(99)).toBeNull();
  });

  it('a component highlight replaces the element box', () => {
    const el = document.createElement('section');
    document.body.appendChild(el);
    register(1, el);
    hooks.highlightValue(1);
    hooks.highlight({ componentId: null });
    expect(shown()).toBe(false);
    expect(labelText()).toBeUndefined();
  });
});
