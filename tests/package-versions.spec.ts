import { describe, it, expect } from 'bun:test';
import { aureliaPackageVersion, packageVersions, pluginPackageVersion, provenForApps } from '@/shared/package-versions';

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
