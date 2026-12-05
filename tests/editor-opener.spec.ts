import { describe, it, expect, beforeEach, mock } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { IAnnouncer } from '@/sidebar/announcer';
import { IEditorOpener, NO_PROJECT_ROOT } from '@/sidebar/editor-opener';

const TARGET = { kind: 'component', id: 'aui-4', componentName: 'user-card' } as const;

describe('EditorOpener', () => {
  let openInEditor: ReturnType<typeof mock>;

  beforeEach(() => {
    localStorage.clear();
    openInEditor = mock(async () => ({ ok: true, message: 'Opened src/a.ts:3 in VS Code' }));
  });

  function create(root = '') {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root, preset: 'vscode', template: '' }));
    const container = DI.createContainer();
    container.register(Registration.instance(SidebarDebugHost, { openInEditor, openFileInEditor: openInEditor }));
    const opener = container.get(IEditorOpener);
    opener.load();
    return { opener, announcer: container.get(IAnnouncer) };
  }

  it('explains the missing folder and opens Settings when nothing is saved or detected', async () => {
    const { opener } = create();
    const openSettings = mock();
    opener.openSettings = openSettings;
    expect(opener.unavailableReason).toBe('Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.');
    expect(await opener.open(TARGET)).toEqual({ ok: false, message: NO_PROJECT_ROOT });
    expect(openSettings.mock.calls).toEqual([['editor-root']]);
    expect(openInEditor).not.toHaveBeenCalled();
  });

  it('uses the detected folder without saving it and says where it came from', async () => {
    const { opener, announcer } = create();
    opener.detectedRoot = 'C:\\dev\\my-app';
    expect(opener.unavailableReason).toBeNull();
    expect(await opener.open(TARGET)).toEqual({ ok: true, message: 'Opened src/a.ts:3 in VS Code (project folder from your dev server)' });
    expect(openInEditor.mock.calls).toEqual([[TARGET, { root: 'C:\\dev\\my-app', preset: 'vscode', template: '' }]]);
    expect(announcer.message).toBe('Opened src/a.ts:3 in VS Code (project folder from your dev server)');
    expect(JSON.parse(localStorage.getItem('au-devtools.editor')!).root).toBe('');
  });

  it('prefers the saved folder over the detected one', async () => {
    const { opener } = create('C:\\dev\\saved');
    opener.detectedRoot = 'C:\\dev\\my-app';
    expect(await opener.open(TARGET)).toEqual({ ok: true, message: 'Opened src/a.ts:3 in VS Code' });
    expect(openInEditor.mock.calls[0][1].root).toBe('C:\\dev\\saved');
  });

  it('opens a chosen file through the same settings and announces the outcome', async () => {
    const { opener, announcer } = create('C:\dev\saved');
    const choice = { path: 'src/a.ts', absolute: 'C:/dev/saved/src/a.ts' };
    expect(await opener.openFile(choice)).toEqual({ ok: true, message: 'Opened src/a.ts:3 in VS Code' });
    expect(openInEditor.mock.calls).toEqual([[choice, { root: 'C:\dev\saved', preset: 'vscode', template: '' }]]);
    expect(announcer.message).toBe('Opened src/a.ts:3 in VS Code');
  });

  it('leaves failures through the detected folder as they are', async () => {
    openInEditor.mockImplementation(async () => ({ ok: false, message: 'Could not open src/a.ts:3' }));
    const { opener } = create();
    opener.detectedRoot = '/home/me/app';
    expect(await opener.open(TARGET)).toEqual({ ok: false, message: 'Could not open src/a.ts:3' });
  });
});
