import { mock } from 'bun:test';
export const nextTick = () => new Promise(res => setTimeout(res, 0));

export function stubPlatform() {
  return {
    queueMicrotask: (cb: Function) => setTimeout(cb as any, 0)
  } as any;
}

export function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    getAllComponents: mock().mockResolvedValue({ tree: [], flat: [] }),
    getExternalPanelsSnapshot: mock().mockResolvedValue({ version: 0, panels: [] }),
    emitExternalPanelEvent: mock().mockResolvedValue(true),
    getInteractionLog: mock().mockResolvedValue([]),
    replayInteraction: mock().mockResolvedValue(true),
    applyInteractionSnapshot: mock().mockResolvedValue(true),
    clearInteractionLog: mock().mockResolvedValue(true),
    updateValues: mock(),
    highlightComponent: mock(),
    unhighlightComponent: mock(),
    startElementPicker: mock(),
    stopElementPicker: mock(),
    startPropertyWatching: mock(),
    stopPropertyWatching: mock(),
    getPropertySnapshot: mock().mockResolvedValue(null),
    refreshSelectedComponent: mock().mockResolvedValue(null),
    checkComponentTreeChanges: mock().mockResolvedValue(false),
    attach: mock(),
    revealInElements: mock(),
    ...overrides
  };
}

let freshSeq = 0;
/** Stand-in for jest.resetModules(): a unique query makes bun evaluate the module (not its deps) again. */
export const importFresh = <T = any>(path: string): Promise<T> => import(`${path}?fresh=${++freshSeq}`);
