import { afterEach, describe, it, expect, mock } from 'bun:test';
import { aureliaPackageVersion, installedPackageUrls, installedVersion, isViteUrl, libraries, packageVersions, pluginPackageVersion, provenAurelia, provenForApps, versionTitle, type PackageVersions } from '@/shared/package-versions';

const CDN = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs';

describe('packageVersions', () => {
  it.each([
    [CDN, 'aurelia', '2.0.0-rc.2'],
    ['https://unpkg.com/@aurelia/kernel@2.0.0-rc.2/dist/esm/index.mjs', '@aurelia/kernel', '2.0.0-rc.2'],
    ['https://esm.sh/@aurelia/runtime-html@2.0.0-rc.2', '@aurelia/runtime-html', '2.0.0-rc.2'],
    ['https://esm.sh/v135/@aurelia/runtime-html@2.0.0/es2022/runtime-html.mjs', '@aurelia/runtime-html', '2.0.0'],
    ['https://ga.jspm.io/npm:aurelia-framework@1.4.1/dist/native-modules/aurelia-framework.js', 'aurelia-framework', '1.4.1'],
    ['http://localhost:9000/jspm_packages/npm/aurelia-framework@1.4.1/aurelia-framework.js', 'aurelia-framework', '1.4.1'],
    ['http://localhost:5173/node_modules/.pnpm/@aurelia+kernel@2.0.0-rc.2/node_modules/@aurelia/kernel/dist/esm/index.dev.mjs', '@aurelia/kernel', '2.0.0-rc.2'],
    ['http://localhost:5173/node_modules/.pnpm/@aurelia+i18n@2.0.0-rc.2_i18next@23.0.0/node_modules/@aurelia/i18n/dist/esm/index.dev.mjs', '@aurelia/i18n', '2.0.0-rc.2'],
    ['http://localhost:5173/node_modules/.bun/@aurelia+kernel@2.0.0-rc.2/node_modules/@aurelia/kernel/dist/esm/index.mjs', '@aurelia/kernel', '2.0.0-rc.2'],
    ['webpack://app/./node_modules/.pnpm/aurelia-framework@1.4.1/node_modules/aurelia-framework/dist/native-modules/aurelia-framework.js', 'aurelia-framework', '1.4.1'],
    ['https://cdn.jsdelivr.net/npm/aurelia-i18n@4.0.4?module', 'aurelia-i18n', '4.0.4'],
  ])('reads %s', (url, name, version) => {
    expect(packageVersions([url])).toEqual({ [name]: { version, url } });
  });

  it.each([
    'http://localhost:5173/node_modules/.vite/deps/aurelia.js?v=1a2b3c4d',
    'http://localhost:5173/node_modules/@aurelia/kernel/dist/esm/index.mjs',
    'https://example.com/assets/index-4f2a.js',
    'https://unpkg.com/aurelia-fake@1.0.0/index.js',
    'https://unpkg.com/left-pad@1.3.0/index.js',
    'https://cdn.jsdelivr.net/npm/i18next@23.0.0/dist/esm/i18next.js',
    'https://unpkg.com/aurelia@2.0/index.js',
    'https://example.com/myaurelia@2.0.0/app.js',
  ])('reads no version from %s', (url) => {
    expect(packageVersions([url])).toEqual({});
  });

  it('drops a package that loads in two versions', () => {
    const versions = packageVersions([
      'https://unpkg.com/@aurelia/kernel@2.0.0-rc.1/dist/esm/index.mjs',
      'https://unpkg.com/@aurelia/kernel@2.0.0-rc.2/dist/esm/index.mjs',
      CDN,
    ]);
    expect(Object.keys(versions)).toEqual(['aurelia']);
  });

  it('keeps the first URL when one version is named twice', () => {
    const other = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/other.mjs';
    expect(packageVersions([CDN, other]).aurelia).toEqual({ version: '2.0.0-rc.2', url: CDN });
  });

  it('reads a thousand URLs quickly', () => {
    const urls = Array.from({ length: 1000 }, (_, i) => `https://example.com/assets/chunk-${i}.js`).concat(CDN);
    const start = performance.now();
    expect(packageVersions(urls).aurelia.version).toBe('2.0.0-rc.2');
    expect(performance.now() - start).toBeLessThan(50);
  });
});

describe('provenAurelia', () => {
  it('gives the exact version per major and what is mixed on Aurelia 2, without a URL of the page', () => {
    const versions = { aurelia: { version: '2.0.1', url: 'x' }, '@aurelia/router': { version: '2.0.0', url: 'y' }, 'aurelia-framework': { version: '1.4.1', url: 'z' } };
    expect(provenAurelia(versions)).toEqual({ exact: { 1: '1.4.1', 2: '2.0.1' }, mixed: ['@aurelia/router is 2.0.0, but Aurelia is 2.0.1'] });
    expect(provenAurelia({})).toEqual({ exact: {}, mixed: [] });
  });
});

describe('aureliaPackageVersion', () => {
  const v2 = packageVersions([
    CDN,
    'https://unpkg.com/@aurelia/kernel@2.0.0-rc.2/dist/esm/index.mjs',
    'https://unpkg.com/@aurelia/runtime-html@2.0.0-rc.2/dist/esm/index.mjs',
  ]);

  it('prefers @aurelia/runtime-html for Aurelia 2', () => {
    expect(aureliaPackageVersion(v2, 2)).toEqual({ name: '@aurelia/runtime-html', version: '2.0.0-rc.2', url: 'https://unpkg.com/@aurelia/runtime-html@2.0.0-rc.2/dist/esm/index.mjs' });
  });

  it('falls back to aurelia', () => {
    expect(aureliaPackageVersion(packageVersions([CDN]), 2)?.name).toBe('aurelia');
  });

  it('reads aurelia-framework for Aurelia 1', () => {
    const v1 = packageVersions(['https://ga.jspm.io/npm:aurelia-framework@1.4.1/dist/native-modules/aurelia-framework.js']);
    expect(aureliaPackageVersion(v1, 1)).toEqual({ name: 'aurelia-framework', version: '1.4.1', url: 'https://ga.jspm.io/npm:aurelia-framework@1.4.1/dist/native-modules/aurelia-framework.js' });
  });

  it('shows nothing when the major differs from the detected version', () => {
    expect(aureliaPackageVersion(v2, 1)).toBeNull();
    expect(aureliaPackageVersion(packageVersions(['https://unpkg.com/aurelia-framework@2.0.0/x.js']), 2)).toBeNull();
  });

  it('shows nothing without a detected version or proof', () => {
    expect(aureliaPackageVersion(v2, null)).toBeNull();
    expect(aureliaPackageVersion({}, 2)).toBeNull();
  });
});

describe('pluginPackageVersion', () => {
  const versions = packageVersions([
    'https://unpkg.com/@aurelia/i18n@2.0.0-rc.2/dist/esm/index.mjs',
    'https://unpkg.com/aurelia-dialog@2.0.0/dist/native-modules/aurelia-dialog.js',
  ]);

  it('maps the built-in rows to their package by the detected version', () => {
    expect(pluginPackageVersion(versions, 'au:i18n', 2)?.name).toBe('@aurelia/i18n');
    expect(pluginPackageVersion(versions, 'au:dialog', 1)).toEqual({ name: 'aurelia-dialog', version: '2.0.0', url: 'https://unpkg.com/aurelia-dialog@2.0.0/dist/native-modules/aurelia-dialog.js' });
  });

  it('shows nothing for other plugins or an unproven package', () => {
    expect(pluginPackageVersion(versions, 'au:dialog', 2)).toBeNull();
    expect(pluginPackageVersion(versions, 'au:validation', 2)).toBeNull();
    expect(pluginPackageVersion(versions, 'cart', 2)).toBeNull();
    expect(pluginPackageVersion(versions, 'au:i18n', null)).toBeNull();
  });
});

describe('installedPackageUrls', () => {
  const ORIGIN = 'http://localhost:5199';
  const CLIENT = `${ORIGIN}/@vite/client`;
  const dep = (file: string, base = '/') => `${ORIGIN}${base}node_modules/.vite/deps/${file}.js?v=1a2b3c4d`;

  it('asks for the packages the dep file names hold, with or without the development entry', () => {
    expect(installedPackageUrls([CLIENT, dep('aurelia_development'), dep('@aurelia_validation-html_development'), dep('@aurelia_router'), dep('i18next'), dep('chunk-3IX4JOBO')], ORIGIN, [2])).toEqual({
      aurelia: `${ORIGIN}/node_modules/aurelia/package.json`,
      '@aurelia/validation-html': `${ORIGIN}/node_modules/@aurelia/validation-html/package.json`,
      '@aurelia/router': `${ORIGIN}/node_modules/@aurelia/router/package.json`,
    });
  });

  it('asks for the core package of the app when no dep names one', () => {
    expect(Object.keys(installedPackageUrls([CLIENT], ORIGIN, [2]))).toEqual(['@aurelia/runtime-html', 'aurelia']);
    expect(Object.keys(installedPackageUrls([CLIENT, dep('aurelia-i18n')], ORIGIN, [1]))).toEqual(['aurelia-i18n', 'aurelia-framework']);
  });

  it('keeps the base path of the dev server', () => {
    expect(installedPackageUrls([`${ORIGIN}/shop/app/@vite/client`], ORIGIN, [1])).toEqual({ 'aurelia-framework': `${ORIGIN}/shop/app/node_modules/aurelia-framework/package.json` });
    expect(installedPackageUrls([dep('aurelia', '/shop/')], ORIGIN, [2])).toEqual({ aurelia: `${ORIGIN}/shop/node_modules/aurelia/package.json` });
  });

  it('asks only for majors the page holds one app of', () => {
    expect(installedPackageUrls([CLIENT, dep('aurelia')], ORIGIN, [])).toEqual({});
    expect(Object.keys(installedPackageUrls([CLIENT, dep('aurelia'), dep('aurelia-framework')], ORIGIN, [1]))).toEqual(['aurelia-framework']);
  });

  it('asks nothing of another origin or of a page without Vite', () => {
    expect(installedPackageUrls([CLIENT], 'http://localhost:51', [2])).toEqual({});
    expect(installedPackageUrls([`${ORIGIN}/assets/index-4f2a.js`, `${ORIGIN}/node_modules/aurelia/dist/index.mjs`, CDN], ORIGIN, [2])).toEqual({});
  });

  it('knows a Vite URL', () => {
    expect([CLIENT, `${CLIENT}?t=1`, dep('x'), `${ORIGIN}/node_modules/.vite-e2e/deps/aurelia.js`].map(isViteUrl)).toEqual([true, true, true, true]);
    expect([`${ORIGIN}/@vite/clients`, `${ORIGIN}/a.js?from=/@vite/client`, 'webpack:///@vite/client'].map(isViteUrl)).toEqual([false, false, false]);
  });

  it('checks a dep name with many hyphens in linear time', () => {
    const start = performance.now();
    // A nested repetition doubles the time with each hyphen: bun gives up after half a second, Chrome hangs
    expect(isViteUrl(`${ORIGIN}/node_modules/.vite/deps/aurelia${'-a'.repeat(40)}.css`)).toBe(true);
    expect(performance.now() - start).toBeLessThan(100);
  });
});

describe('installedVersion', () => {
  const realFetch = globalThis.fetch;
  const URL = 'http://localhost:5199/node_modules/aurelia/package.json';
  const answer = (body: string, type = 'application/json', status = 200) => {
    const fetched = mock(async (_url: string, _init: RequestInit) => new Response(body, { status, headers: { 'Content-Type': type } }));
    globalThis.fetch = fetched as unknown as typeof fetch;
    return fetched;
  };

  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('reads the version of the package it asked for, without credentials', async () => {
    const fetched = answer('{"name":"aurelia","version":"2.0.0-rc.2"}');
    expect(await installedVersion('aurelia', URL)).toBe('2.0.0-rc.2');
    expect(fetched.mock.calls[0][0]).toBe(URL);
    expect(fetched.mock.calls[0][1]).toMatchObject({ credentials: 'omit', redirect: 'error' });
  });

  it.each([
    ['the index.html fallback', '<!doctype html>', 'text/html', 200],
    ['JSON served as HTML', '{"name":"aurelia","version":"2.0.0"}', 'text/html', 200],
    ['another package', '{"name":"my-app","version":"2.0.0"}', 'application/json', 200],
    ['no version', '{"name":"aurelia"}', 'application/json', 200],
    ['a workspace version', '{"name":"aurelia","version":"workspace"}', 'application/json', 200],
    ['a missing file', '{"name":"aurelia","version":"2.0.0"}', 'application/json', 404],
    ['broken JSON', '{', 'application/json', 200],
    ['null', 'null', 'application/json', 200],
  ])('answers unknown for %s', async (_label, body, type, status) => {
    answer(body, type, status);
    expect(await installedVersion('aurelia', URL)).toBeNull();
  });

  it('answers unknown when the request fails', async () => {
    globalThis.fetch = mock(async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch;
    expect(await installedVersion('aurelia', URL)).toBeNull();
  });
});

describe('versionTitle', () => {
  it('names the installed package, else the URL', () => {
    expect(versionTitle({ name: 'aurelia', version: '2.0.0-rc.2', url: 'http://x/package.json', installed: true })).toBe('Installed: aurelia 2.0.0-rc.2');
    expect(versionTitle({ name: 'aurelia', version: '2.0.0-rc.2', url: CDN })).toBe(`From aurelia in ${CDN}`);
  });
});

describe('libraries', () => {
  const set = (versions: Record<string, string>): PackageVersions => Object.fromEntries(Object.entries(versions).map(([name, version]) => [name, { version, url: '' }]));
  const of = (versions: Record<string, string>, major = 2) => libraries(set(versions), major, aureliaPackageVersion(set(versions), major));

  const shown = (versions: Record<string, string>, major = 2) => {
    const found = of(versions, major);
    return found && [found.title, ...found.list.map(({ name, version, differs }) => [name, version, differs].filter(Boolean).join(' '))];
  };

  it('names the version once when all have it', () => {
    expect(shown({ aurelia: '2.0.0', '@aurelia/kernel': '2.0.0', '@aurelia/state': '2.0.0', '@aurelia/i18n': '2.0.0', '@aurelia/router': '2.0.0' })).toEqual(['Libraries (3), all 2.0.0', 'i18n', 'router', 'state']);
  });

  it('sets a version beside the packages that differ only', () => {
    expect(of({ aurelia: '2.0.0', '@aurelia/state': '2.0.0', '@aurelia/router': '2.0.0-rc.2' })).toEqual({
      title: 'Libraries (2)',
      list: [
        { name: 'router', version: '2.0.0-rc.2', title: '@aurelia/router is 2.0.0-rc.2, but Aurelia is 2.0.0. Mixed versions can cause errors.', differs: true },
        { name: 'state', version: '', title: '@aurelia/state 2.0.0', differs: false },
      ],
    });
  });

  it('leaves out what every Aurelia 2 app or the router brings along, unless its version differs', () => {
    const internal = Object.fromEntries(['kernel', 'metadata', 'platform', 'platform-browser', 'runtime', 'template-compiler', 'expression-parser', 'route-recognizer'].map((name) => [`@aurelia/${name}`, '2.0.0']));
    expect(of({ ...internal, '@aurelia/runtime-html': '2.0.0', aurelia: '2.0.0' })).toBeNull();
    expect(shown({ ...internal, '@aurelia/runtime-html': '2.0.0', '@aurelia/kernel': '2.0.0-rc.2', '@aurelia/state': '2.0.0' })).toEqual(['Libraries (2)', 'kernel 2.0.0-rc.2 true', 'state']);
  });

  it('marks nothing while the Aurelia version is unknown', () => {
    expect(shown({ '@aurelia/state': '2.0.0', '@aurelia/i18n': '2.0.0-rc.2' })).toEqual(['Libraries (2)', 'i18n 2.0.0-rc.2', 'state 2.0.0']);
    expect(shown({ '@aurelia/state': '2.0.0', '@aurelia/i18n': '2.0.0', '@aurelia/metadata': '2.0.1' })).toEqual(['Libraries (2), all 2.0.0', 'i18n', 'state']);
  });

  it('lists only the libraries of Aurelia 1, always with their own version', () => {
    expect(shown({ 'aurelia-framework': '1.4.1', 'aurelia-binding': '2.5.4', 'aurelia-i18n': '4.0.4', 'aurelia-store': '1.7.0', '@aurelia/router': '2.0.0' }, 1)).toEqual(['Libraries (2)', 'i18n 4.0.4', 'store 1.7.0']);
    expect(shown({ 'aurelia-framework': '1.4.1', 'aurelia-router': '1.4.1' }, 1)).toEqual(['Libraries (1)', 'router 1.4.1']);
  });

  it('has nothing without a further package', () => {
    expect(of({ aurelia: '2.0.0' })).toBeNull();
    expect(of({})).toBeNull();
  });
});

describe('provenForApps', () => {
  const versions = packageVersions([
    'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs',
    'https://unpkg.com/@aurelia/i18n@2.0.0-rc.2/dist/esm/index.mjs',
    'https://unpkg.com/aurelia-dialog@2.0.0/dist/native-modules/aurelia-dialog.js',
  ]);

  it('keeps the packages of a major the frame holds one app of', () => {
    expect(Object.keys(provenForApps(versions, [{ version: 2 }]))).toEqual(['aurelia', '@aurelia/i18n']);
    expect(Object.keys(provenForApps(versions, [{ version: 1 }]))).toEqual(['aurelia-dialog']);
  });

  it('drops a major with two apps or none', () => {
    expect(provenForApps(versions, [{ version: 2 }, { version: 2 }])).toEqual({});
    expect(provenForApps(versions, [])).toEqual({});
  });
});
