import { describe, it, expect, beforeEach, jest, mock } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { IAnnouncer } from '@/sidebar/announcer';
import { CHANGE_EDITOR, HAND_OVER_MS, IEditorOpener, NO_PROJECT_ROOT, NO_TEMPLATE } from '@/sidebar/editor-opener';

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
    opener.setOrigin('http://localhost:4173');
    opener.claimOldRoot();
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

  it('names the program in a title, and Settings only until an editor is saved', () => {
    const { opener } = create('C:/dev/app');
    expect(opener.titleOf('Open the component class', 'Alt+Shift+O')).toBe('Open the component class in VS Code (Alt+Shift+O)');
    localStorage.clear();
    opener.load();
    expect(opener.titleOf('Open the component class')).toBe(NO_PROJECT_ROOT);
    opener.detectedRoot = 'C:/dev/app';
    expect(CHANGE_EDITOR).toBe('Change it in Settings > Editor.');
    expect(opener.titleOf('Open the component class', 'Alt+Shift+O')).toBe('Open the component class in JetBrains IDEs (Alt+Shift+O). Change it in Settings > Editor.');
    opener.save({ ...opener.prefs, preset: 'jetbrains' });
    expect(opener.titleOf('Open the component class')).toBe('Open the component class in JetBrains IDEs');
    opener.save({ ...opener.prefs, preset: 'custom', template: 'x' });
    expect(opener.titleOf('Open the component class')).toBe(NO_TEMPLATE);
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
    const { opener, announcer } = create('C:/dev/saved');
    const choice = { path: 'src/a.ts', absolute: 'C:/dev/saved/src/a.ts' };
    expect(await opener.openFile(choice)).toEqual({ ok: true, message: 'Opened src/a.ts:3 in VS Code' });
    expect(openInEditor.mock.calls).toEqual([[choice, { root: 'C:/dev/saved', preset: 'vscode', template: '' }]]);
    expect(announcer.message).toBe('Opened src/a.ts:3 in VS Code');
  });

  it('leaves failures through the detected folder as they are', async () => {
    openInEditor.mockImplementation(async () => ({ ok: false, message: 'Could not open src/a.ts:3' }));
    const { opener } = create();
    opener.detectedRoot = '/home/me/app';
    expect(await opener.open(TARGET)).toEqual({ ok: false, message: 'Could not open src/a.ts:3' });
  });

  describe('note', () => {
    const REFUSED = 'Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied.';
    const noteOf = async (target: any, result: unknown) => {
      openInEditor.mockImplementation(async () => result);
      const { opener } = create('C:/dev/app');
      await opener.open(target);
      return opener.note;
    };

    it('names the file and the reason, and says once that it did not open', async () => {
      expect(await noteOf(TARGET, { ok: false, file: 'counter.ts', message: 'No JetBrains IDE answers on port 63342.' })).toBe('Could not open counter.ts in your editor: No JetBrains IDE answers on port 63342.');
      expect(await noteOf(TARGET, { ok: false, file: 'counter.ts', message: REFUSED })).toBe('Could not open counter.ts in your editor: In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied.');
      expect(await noteOf(TARGET, { ok: false, file: 'counter.ts', message: 'Your editor answered 500 and did not open the file. The path is copied.' })).toBe('Could not open counter.ts in your editor: Your editor answered 500. The path is copied.');
    });

    it('names what was asked for while the file is not known, and turns a code into a sentence', async () => {
      const gone = { ok: false, message: 'gone' };
      const site = { kind: 'site', site: { url: 'http://localhost/assets/app.js?v=1', line: 1, column: 1 } };
      expect(await noteOf(site, gone)).toBe('Could not open app.js in your editor: It is no longer on the page.');
      expect(await noteOf({ kind: 'member', id: 'aui-4', member: 'increment' }, gone)).toStartWith('Could not open increment in your editor: ');
      expect(await noteOf({ kind: 'service', containerId: 'root:0', name: 'AuthService' }, gone)).toStartWith('Could not open AuthService in your editor: ');
      expect(await noteOf(TARGET, gone)).toStartWith('Could not open user-card in your editor: ');
    });

    it('names same-named files as the reason and does not ask to pick where nothing can be picked', async () => {
      const message = 'Several files are named user-card. Pick one:';
      expect(await noteOf(TARGET, { ok: false, message, choices: [] })).toBe('Could not open user-card in your editor: Several files are named user-card.');
    });

    it('says nothing for an opened file or a missing project folder', async () => {
      expect(await noteOf(TARGET, { ok: true, message: 'Opened src/a.ts:3 in VS Code' })).toBeNull();
      const { opener } = create();
      await opener.open(TARGET);
      expect(opener.note).toBeNull();
    });

    it('drops a failure on the next action and at the next call', async () => {
      openInEditor.mockImplementation(async () => ({ ok: false, message: 'no' }));
      const { opener } = create('C:/dev/app');
      await opener.open(TARGET);
      expect(opener.note).not.toBeNull();
      opener.dropFailure();
      expect(opener.note).toBeNull();
      await opener.open(TARGET);
      const next = opener.open(TARGET);
      expect(opener.note).toBeNull();
      await next;
    });

    it('keeps a hand-over for its time, also after a click, and a new call starts over', async () => {
      jest.useFakeTimers();
      try {
        openInEditor.mockImplementation(async () => ({ ok: true, message: 'Sent src/a.ts:3 to VS Code.' }));
        const { opener } = create('C:/dev/app');
        await opener.open(TARGET);
        opener.dropFailure();
        jest.advanceTimersByTime(HAND_OVER_MS - 1);
        expect(opener.note).toBe('Sent src/a.ts:3 to VS Code.');
        await opener.open(TARGET);
        jest.advanceTimersByTime(HAND_OVER_MS - 1);
        expect(opener.note).toBe('Sent src/a.ts:3 to VS Code.');
        jest.advanceTimersByTime(1);
        expect(opener.note).toBeNull();
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('root per origin', () => {
    const A = 'http://localhost:5173';
    const B = 'http://localhost:4181';
    const opener = () => DI.createContainer().register(Registration.instance(SidebarDebugHost, { openInEditor, openFileInEditor: openInEditor })).get(IEditorOpener);

    it('sends each origin its own root and keeps the editor choice global', async () => {
      const first = opener();
      first.setOrigin(A);
      first.save({ root: 'C:/dev/app-a', preset: 'zed', template: '' });
      const second = opener();
      second.setOrigin(B);
      expect(second.prefs).toEqual({ root: '', preset: 'zed', template: '' });
      second.save({ ...second.prefs, root: 'C:/dev/app-b' });
      expect(localStorage.getItem(`au-devtools.editor-root.${A}`)).toBe('C:/dev/app-a');
      expect(localStorage.getItem(`au-devtools.editor-root.${B}`)).toBe('C:/dev/app-b');
      expect(JSON.parse(localStorage.getItem('au-devtools.editor')!)).toEqual({ preset: 'zed', template: '' });
      first.load();
      await first.open(TARGET);
      await second.open(TARGET);
      expect(openInEditor.mock.calls.map((call) => call[1].root)).toEqual(['C:/dev/app-a', 'C:/dev/app-b']);
    });

    it('moves an old global root only to the first origin that claims it as an app', () => {
      localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/dev/app', preset: 'vscode', template: '' }));
      const unrelated = opener();
      unrelated.setOrigin('https://example.com');
      expect(unrelated.prefs.root).toBe('');
      expect(JSON.parse(localStorage.getItem('au-devtools.editor')!).root).toBe('C:/dev/app');
      const first = opener();
      first.setOrigin(A);
      first.claimOldRoot();
      expect(first.prefs.root).toBe('C:/dev/app');
      expect(localStorage.getItem(`au-devtools.editor-root.${A}`)).toBe('C:/dev/app');
      expect(JSON.parse(localStorage.getItem('au-devtools.editor')!)).toEqual({ preset: 'vscode', template: '' });
      const second = opener();
      second.setOrigin(B);
      second.claimOldRoot();
      second.detectedRoot = 'C:/dev/other';
      expect(second.prefs.root).toBe('');
      expect(second.effectiveRoot).toBe('C:/dev/other');
    });

    it('stores no root while the origin is unknown and removes an emptied one', () => {
      const unknown = opener();
      unknown.save({ root: 'C:/dev/app', preset: 'vscode', template: '' });
      expect(Object.keys(localStorage).filter((key) => key.startsWith('au-devtools.editor-root.'))).toEqual([]);
      expect(JSON.parse(localStorage.getItem('au-devtools.editor')!)).toEqual({ preset: 'vscode', template: '' });
      const known = opener();
      known.setOrigin(A);
      known.save({ root: 'C:/dev/app', preset: 'vscode', template: '' });
      known.save({ root: ' ', preset: 'vscode', template: '' });
      expect(localStorage.getItem(`au-devtools.editor-root.${A}`)).toBeNull();
    });
  });
});
