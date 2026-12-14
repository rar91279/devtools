import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import { importFresh } from './helpers';
import type * as EditorLink from '@/shared/editor-link';

const FILE = 'http://localhost:63342/api/file/C:/dev/app/src/user-card.ts:12:3';
const about = (productName: string) => new Response(JSON.stringify({ name: `${productName} 2026.3`, productName }));
const refuse = () => new Response('', { status: 404 });
const never = () => new Promise<Response>(() => {});

type Answer = (url: string) => Response | Promise<Response>;

const noExternal = () => false;

describe('openEditorUrl', () => {
  let link: typeof EditorLink;
  let answers: Map<string, Answer>;
  let fetchMock: ReturnType<typeof mock>;
  const realFetch = globalThis.fetch;

  const answer = (url: string, reply: Answer) => answers.set(url, reply);
  const urls = () => fetchMock.mock.calls.map(([url]) => String(url));

  beforeEach(async () => {
    link = await importFresh('@/shared/editor-link');
    answers = new Map();
    fetchMock = mock(async (url: string) => {
      const reply = answers.get(url);
      if (!reply) throw new TypeError('Failed to fetch');
      return reply(url);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    jest.useRealTimers();
  });

  it('asks without a referrer or credentials and reports opened with the product name for a 2xx', async () => {
    answer('http://localhost:63342/api/about', () => about('WebStorm'));
    answer(FILE, () => new Response(''));
    expect(await link.openEditorUrl(FILE, noExternal)).toEqual({ kind: 'opened', product: 'WebStorm' });
    for (const [, init] of fetchMock.mock.calls) {
      expect(init).toMatchObject({ referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store' });
      expect(init.mode).toBeUndefined();
    }
  });

  it.each([404, 403])('reports no file service for %i while /api/about answers, and scans no other ports', async (status) => {
    answer('http://localhost:63342/api/about', () => about('WebStorm'));
    answer(FILE, () => new Response('', { status }));
    expect(await link.openEditorUrl(FILE, noExternal)).toEqual({ kind: 'no-file-service', product: 'WebStorm' });
    expect(urls().sort()).toEqual(['http://localhost:63342/api/about', FILE]);
  });

  it('reports refused when /api/about is refused too', async () => {
    answer('http://localhost:63342/api/about', refuse);
    answer(FILE, refuse);
    expect(await link.openEditorUrl(FILE, noExternal)).toEqual({ kind: 'refused', product: null, status: 404 });
  });

  it('reports refused for other failures while /api/about answers', async () => {
    answer('http://localhost:63342/api/about', () => about('WebStorm'));
    answer(FILE, () => new Response('', { status: 500 }));
    expect(await link.openEditorUrl(FILE, noExternal)).toEqual({ kind: 'refused', product: 'WebStorm', status: 500 });
  });

  it('finds the JetBrains IDEs on the given ports in port order', async () => {
    answer('http://localhost:63350/api/about', () => about('PyCharm'));
    answer('http://localhost:63343/api/about', () => about('RustRover'));
    answer('http://localhost:63342/api/about', refuse);
    expect(await link.findJetBrainsIdes([63350, 63342, 63343])).toEqual([{ port: 63343, product: 'RustRover' }, { port: 63350, product: 'PyCharm' }]);
  });

  it('reads the product name on every open, so a different IDE on the port gets its own name', async () => {
    answer('http://localhost:63342/api/about', () => about('WebStorm'));
    answer(FILE, () => new Response(''));
    await link.openEditorUrl(FILE, noExternal);
    answer('http://localhost:63342/api/about', () => about('IntelliJ IDEA'));
    expect(await link.openEditorUrl(FILE, noExternal)).toEqual({ kind: 'opened', product: 'IntelliJ IDEA' });
  });

  it('has no product name when /api/about does not answer', async () => {
    answer(FILE, refuse);
    expect(await link.openEditorUrl(FILE, noExternal)).toEqual({ kind: 'refused', product: null, status: 404 });
  });

  it('reports no answer and names the IDEs that answer on the other ports 63342-63352', async () => {
    answer('http://localhost:63343/api/about', () => about('RustRover'));
    answer('http://localhost:63350/api/about', () => about('PyCharm'));
    expect(await link.openEditorUrl(FILE, noExternal)).toEqual({ kind: 'no-answer', others: [{ port: 63343, product: 'RustRover' }, { port: 63350, product: 'PyCharm' }] });
    const scanned = urls().filter((url) => url.endsWith('/api/about')).map((url) => Number(new URL(url).port));
    expect([...new Set(scanned)].sort()).toEqual([63342, 63343, 63344, 63345, 63346, 63347, 63348, 63349, 63350, 63351, 63352]);
  });

  it('reports no answer after 3 seconds without a reply', async () => {
    jest.useFakeTimers();
    for (let port = 63342; port <= 63352; port++) answer(`http://localhost:${port}/api/about`, never);
    answer(FILE, never);
    let outcome: unknown;
    void link.openEditorUrl(FILE, noExternal).then((value) => (outcome = value));
    await Promise.resolve();
    jest.advanceTimersByTime(3000);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    jest.advanceTimersByTime(3000);
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(outcome).toEqual({ kind: 'no-answer', others: [] });
  });

  it('asks nothing else for an http editor that is not a JetBrains /api/file URL', async () => {
    answer('http://localhost:9000/open?file=a.ts', refuse);
    expect(await link.openEditorUrl('http://localhost:9000/open?file=a.ts', noExternal)).toEqual({ kind: 'refused', product: null, status: 404 });
    expect(await link.openEditorUrl('http://localhost:9001/open?file=a.ts', noExternal)).toEqual({ kind: 'no-answer', others: [] });
    expect(urls()).toEqual(['http://localhost:9000/open?file=a.ts', 'http://localhost:9001/open?file=a.ts']);
  });

  it('hands other schemes to openExternal', async () => {
    const openExternal = mock((url: string) => url.startsWith('zed:'));
    expect(await link.openEditorUrl('zed://file/C:/a.ts:1:1', openExternal)).toEqual({ kind: 'opened', product: null });
    expect(await link.openEditorUrl('vscode://file/C:/a.ts:1:1', openExternal)).toEqual({ kind: 'no-answer', others: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('knows a JetBrains URL by its /api/file path', () => {
    expect(link.isJetBrainsUrl(FILE)).toBe(true);
    expect(link.isJetBrainsUrl('http://localhost:4300/api/file?file=a.ts')).toBe(true);
    expect(link.isJetBrainsUrl('zed://file/C:/a.ts')).toBe(false);
  });
});
