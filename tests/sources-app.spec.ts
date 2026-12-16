import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { DI } from 'aurelia';
import { SourcesApp } from '@/sources/sources-app';
import { LAST_SELECTION_EVENT, LAST_SELECTION_KEY, PANEL_VISIBILITY_EVENT } from '@/shared/types';

function stubDebugHost() {
  let sourcesListener: () => void = () => {};
  return {
    frameURL: null as string | null,
    attach: mock(),
    detach: mock(),
    setActive: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    getExtensionVersion: mock().mockReturnValue('2.0.0'),
    detectWorkspaceRoot: mock().mockResolvedValue(null),
    getThemeName: mock().mockReturnValue('default'),
    onThemeChange: mock().mockReturnValue(mock()),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    onSourcesSelectionChanged: mock((listener: () => void) => {
      sourcesListener = listener;
      return mock();
    }),
    firePause: () => sourcesListener(),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue({ state: 'detected', version: 2 }),
    getPageUrl: mock().mockResolvedValue(''),
    selectFrame: mock().mockResolvedValue(true),
    selectComponentByKey: mock(),
    stopPicker: mock(),
    getPropertySnapshot: mock().mockResolvedValue(null),
    selectConsoleReference: mock().mockResolvedValue([]),
    getConsoleReferences: mock().mockResolvedValue([]),
    collectionStamps: mock().mockResolvedValue([]),
    watchComponent: mock().mockResolvedValue(true),
    unwatchComponent: mock().mockResolvedValue(true),
    stopPropertyWatching: mock(),
    revealHostElement: mock().mockResolvedValue(true),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('SourcesApp', () => {
  let app: any;
  let debugHost: ReturnType<typeof stubDebugHost>;

  beforeEach(() => {
    localStorage.clear();
    delete (window as any)[LAST_SELECTION_KEY];
    debugHost = stubDebugHost();
    app = DI.createContainer().get(SourcesApp);
    app.debugHost = debugHost;
  });

  afterEach(() => {
    app.detaching();
    delete (window as any)[LAST_SELECTION_KEY];
  });

  it('shows the empty state with no selection', async () => {
    app.attaching();
    await flush();
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    expect(app.showEmpty).toBe(true);
    expect(app.emptyText).toBe('Shows the component last selected in the Aurelia panel or the Elements pane.');
  });

  it('never follows the Elements selection, whatever the setting says', () => {
    localStorage.setItem('au-devtools.followSelection', 'true');
    app.attaching();
    expect(app.followChromeSelection).toBe(false);
  });

  it('reads the selection handed over before it started', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    expect(debugHost.selectFrame).not.toHaveBeenCalled();
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('aui-4');
  });

  it('reads the selection handed over on show, in its frame', async () => {
    app.attaching();
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-7', frameUrl: 'http://localhost:4173/frame.html' };
    window.dispatchEvent(new Event(LAST_SELECTION_EVENT));
    await flush();
    expect(debugHost.selectFrame).toHaveBeenCalledWith('http://localhost:4173/frame.html', 'sources');
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('aui-7');
  });

  it('reads again at each pause and on Refresh', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.firePause();
    app.refresh();
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(3);
  });

  it('a component link shows that component in the pane and keeps it at the next pause', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.selectComponentByKey = mock().mockResolvedValue(true);
    await app.selectInPane('aui-1');
    debugHost.firePause();
    expect(debugHost.selectComponentByKey.mock.calls).toEqual([['aui-1'], ['aui-1']]);
    expect(debugHost.revealHostElement).not.toHaveBeenCalled();
    expect(readFileSync(resolvePath(import.meta.dir, '../src/sources/sources-app.html'), 'utf8')).toContain('select-component.bind="selectInPane"');
  });

  it('announces a linked component that is gone', async () => {
    debugHost.selectComponentByKey = mock().mockResolvedValue(false);
    const announce = spyOn(app.announcer, 'announce');
    await app.selectInPane('aui-9');
    expect(announce).toHaveBeenCalledWith('This component is no longer on the page. Select it again.');
  });

  it('forgets its component when the page navigates or reloads', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-3', frameUrl: null };
    app.attaching();
    await flush();
    app.selectedElement = { name: 'user-card', key: 'aui-3' };
    debugHost.selectComponentByKey.mockClear();
    app.onInspectedPageNavigated();
    debugHost.firePause();
    app.refresh();
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    expect(app.selectedElement).toBeNull();
    expect(app.showEmpty).toBe(true);
  });

  it('skips pauses while hidden and reads once when shown again', async () => {
    (window as any)[LAST_SELECTION_KEY] = { componentId: 'aui-4', frameUrl: null };
    app.attaching();
    await flush();
    debugHost.selectComponentByKey.mockClear();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    debugHost.firePause();
    debugHost.firePause();
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
  });

  it('stops listening for pauses when detached', () => {
    app.attaching();
    const stop = debugHost.onSourcesSelectionChanged.mock.results[0].value;
    app.detaching();
    expect(stop).toHaveBeenCalled();
  });

  it('shows the inspector without edit controls, with the note under the header', () => {
    const html = readFileSync(resolvePath(import.meta.dir, '../src/sources/sources-app.html'), 'utf8');
    expect(html).toContain('editable.bind="false"');
    expect(html).not.toContain('readonly.bind');
    expect(html).toContain('<span class="toolbar-note" title="Edit values in the Aurelia panel or the Elements pane.">Read only. Edit values in the Aurelia panel or the Elements pane.</span>');
    expect(html).not.toContain('inspector-note');
    expect(html).toContain('surface="sources"');
    expect(html).not.toContain('<settings-page');
  });

  it('binds the Updates section to the shared Track updates state, and Turn on sets it on', async () => {
    const html = readFileSync(resolvePath(import.meta.dir, '../src/sources/sources-app.html'), 'utf8');
    expect(html).toContain('update-highlight.bind="updateHighlight"');
    expect(html).toContain('turn-on-updates.bind="() => turnOnUpdateHighlight()"');
    (debugHost as any).enableUpdateHighlight = mock().mockResolvedValue({ enabled: true, status: 'ok' });
    app.turnOnUpdateHighlight();
    await flush();
    expect(app.updateHighlight).toBe(true);
    expect(localStorage.getItem('au-devtools.updateHighlight')).toBe('true');
    expect((debugHost as any).enableUpdateHighlight).toHaveBeenCalledWith(true, false);
  });
});
