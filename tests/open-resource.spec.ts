import { describe, it, expect, mock, beforeEach, afterEach } from 'bun:test';
import './setup';
import { createWorkspaceRoots, mappedOriginals, openResource, pageScripts } from '@/shared/open-resource';

const devtools = () => (globalThis as any).chrome.devtools;

describe('open-resource', () => {
  let saved: { openResource: unknown; getResources: unknown; fetch: typeof fetch };

  beforeEach(() => {
    saved = { openResource: devtools().panels.openResource, getResources: devtools().inspectedWindow.getResources, fetch: globalThis.fetch };
  });

  afterEach(() => {
    devtools().panels.openResource = saved.openResource;
    devtools().inspectedWindow.getResources = saved.getResources;
    globalThis.fetch = saved.fetch;
  });

  it('openResource answers false without the DevTools API', async () => {
    delete devtools().panels.openResource;
    expect(await openResource('http://x/a.js', 3, 1)).toBe(false);
  });

  it('openResource clamps positions and reads an error status', async () => {
    const open = mock((_u: string, _l: number, _c: number, done: (status?: { isError?: boolean }) => void) => done(_u.endsWith('bad.js') ? { isError: true } : undefined));
    devtools().panels.openResource = open;
    expect(await openResource('http://x/a.js', -1, -2)).toBe(true);
    expect(open.mock.calls[0].slice(0, 3)).toEqual(['http://x/a.js', 0, 0]);
    expect(await openResource('http://x/bad.js', 0, 0)).toBe(false);
  });

  it('pageScripts lists scripts and documents, or nothing without the API', async () => {
    delete devtools().inspectedWindow.getResources;
    expect(await pageScripts()).toEqual([]);
    devtools().inspectedWindow.getResources = (cb: (resources: unknown[]) => void) => cb([
      { url: 'http://x/', type: 'document', getContent: (done: (c: string) => void) => done('<html>') },
      { url: 'http://x/a.js', type: 'script', getContent: (done: (c: string | null) => void) => done(null) },
      { url: 'http://x/a.css', type: 'stylesheet', getContent: () => undefined },
    ]);
    const scripts = await pageScripts();
    expect(scripts.map((s) => [s.url, s.document])).toEqual([['http://x/', true], ['http://x/a.js', false]]);
    expect(await scripts[0].content()).toBe('<html>');
    expect(await scripts[1].content()).toBeNull();
  });

  it('workspace roots are read once per local origin until cleared, never for a remote one', async () => {
    const fetchMock = mock(async () => new Response(JSON.stringify({ workspace: { root: '/home/me/app' } })));
    globalThis.fetch = fetchMock as any;
    const roots = createWorkspaceRoots();
    expect(await roots.detect('https://example.com')).toBeNull();
    expect(await roots.detect(null)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await roots.detect('http://localhost:4173')).toBe('/home/me/app');
    expect(await roots.detect('http://localhost:4173')).toBe('/home/me/app');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    roots.clear();
    await roots.detect('http://localhost:4173');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('mappedOriginals lists the http source-mapped originals that are not also listed as scripts', async () => {
    delete devtools().inspectedWindow.getResources;
    expect(await mappedOriginals()).toEqual([]);
    const resource = (url: string, type: string) => ({ url, type, getContent: () => undefined });
    devtools().inspectedWindow.getResources = (cb: (resources: unknown[]) => void) => cb([
      resource('http://x/src/app.ts', 'sm-script'),
      resource('http://x/src/a.ts', 'sm-script'),
      resource('http://x/src/a.ts', 'script'),
      resource('webpack:///src/b.ts', 'sm-script'),
      resource('http://x/src/c.css', 'sm-stylesheet'),
    ]);
    expect(await mappedOriginals()).toEqual(['http://x/src/app.ts']);
  });
});
