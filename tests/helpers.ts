import { mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
export const nextTick = () => new Promise(res => setTimeout(res, 0));

export function stubPlatform() {
  return {
    queueMicrotask: (cb: Function) => setTimeout(cb as any, 0)
  } as any;
}

export function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    getAllComponents: mock().mockResolvedValue({ tree: [], flat: [] }),
    getErrors: mock().mockResolvedValue([]),
    getPendingActivation: mock().mockResolvedValue(false),
    getPlugins: mock().mockResolvedValue([]),
    getPluginPanels: mock().mockResolvedValue([]),
    getPluginSections: mock().mockResolvedValue([]),
    runPluginAction: mock().mockResolvedValue({ ok: true }),
    editPluginValue: mock().mockResolvedValue({ ok: true }),
    configureTimeline: mock().mockResolvedValue({ recording: false, layers: ['events', 'event-bus', 'navigation'], bufferSize: 500 }),
    getTimeline: mock().mockResolvedValue({ rows: [], dropped: 0, config: { recording: false, layers: ['events', 'event-bus', 'navigation'], bufferSize: 500 } }),
    clearTimeline: mock().mockResolvedValue(true),
    highlightComponent: mock(),
    unhighlightComponent: mock(),
    startPicker: mock().mockResolvedValue(true),
    stopPicker: mock(),
    highlight: mock().mockResolvedValue(true),
    openInSources: mock().mockResolvedValue(true),
    startPropertyWatching: mock(),
    stopPropertyWatching: mock(),
    getPropertySnapshot: mock().mockResolvedValue(null),
    refreshSelectedComponent: mock().mockResolvedValue(null),
    checkComponentTreeChanges: mock().mockResolvedValue(false),
    attach: mock(),
    revealInElements: mock().mockResolvedValue(true),
    ...overrides
  };
}

let freshSeq = 0;
/** Stand-in for jest.resetModules(): a unique query makes bun evaluate the module (not its deps) again. */
export const importFresh = <T = any>(path: string): Promise<T> => import(`${path}?fresh=${++freshSeq}`);

/** Pairs a view model with its template the way the Vite conventions plugin does at build time; templates using nav-action get it as a dependency, as main.ts registers it globally. */
export async function defineElement<T extends new (...args: any[]) => any>(name: string, type: T, templatePath: string) {
  const { CustomElement } = await import('aurelia');
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const template = readFileSync(resolve(__dirname, '..', templatePath), 'utf8');
  const dependencies = template.includes('<nav-action') ? [await navActionElement()] : [];
  return CustomElement.define({ name, template, dependencies }, type);
}

let navAction: unknown;
async function navActionElement() {
  const { NavAction } = await import('../src/sidebar/components/nav-action');
  return (navAction ??= await defineElement('nav-action', NavAction, 'src/sidebar/components/nav-action.html'));
}

export const controlNames = (root: ParentNode, selector: string): string[] =>
  [...root.querySelectorAll(selector)].flatMap((toolbar) =>
    [...toolbar.querySelectorAll<HTMLElement>('button, input, select')].map(
      (control) => control.getAttribute('aria-label') ?? (control.tagName === 'SELECT' ? 'select' : control.textContent!.replace(/\s+/g, ' ').trim())
    )
  );

/** The shared component styles as the bundler sees them: `sidebar-app.css` with its `@import`s inlined. */
export function readSharedStyles(): string {
  const entry = resolve(__dirname, '../src/sidebar/sidebar-app.css');
  return readFileSync(entry, 'utf8').replace(/@import '([^']+)';/g, (_, file: string) => readFileSync(resolve(dirname(entry), file), 'utf8'));
}
