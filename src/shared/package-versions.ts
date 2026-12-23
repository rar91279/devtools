/** A package version named by a script URL DevTools lists, with that URL as the proof */
export interface PackageVersion { version: string; url: string }
export type PackageVersions = Record<string, PackageVersion>;
export interface NamedVersion extends PackageVersion { name: string }

const AURELIA_1 = ['framework', 'binding', 'templating', 'templating-resources', 'templating-binding', 'templating-router', 'router', 'i18n', 'validation', 'store', 'dialog',
  'dependency-injection', 'metadata', 'loader', 'loader-default', 'pal', 'pal-browser', 'task-queue', 'event-aggregator', 'history', 'history-browser', 'path', 'logging',
  'logging-console', 'bootstrapper', 'fetch-client', 'http-client', 'polyfills'];
const KNOWN = new Set(['aurelia', ...AURELIA_1.map((name) => `aurelia-${name}`)]);
const known = (name: string) => KNOWN.has(name) || /^@aurelia\/[a-z0-9-]+$/.test(name);

// <name>@x.y.z[-pre] after a path start; pnpm and bun write scopes as @scope+name and add peers after "_"
const NAMED = /(?:^|[/:])((?:@[a-z0-9-]+[/+])?[a-z0-9][a-z0-9.-]*)@(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?=[/_?#]|$)/g;

export function packageVersions(urls: string[]): PackageVersions {
  const found: Record<string, PackageVersion | null> = {};
  for (const url of urls) {
    for (const [, raw, version] of url.matchAll(NAMED)) {
      const name = raw.replace('+', '/');
      if (!known(name)) continue;
      const seen = found[name];
      if (seen === undefined) found[name] = { version, url };
      else if (seen && seen.version !== version) found[name] = null;
    }
  }
  return Object.fromEntries(Object.entries(found).filter((entry): entry is [string, PackageVersion] => entry[1] !== null));
}

const majorOf = (name: string) => (name.startsWith('aurelia-') ? 1 : 2);

/** The versions that apply to an app: only for a major the frame holds exactly one app of */
export function provenForApps(versions: PackageVersions, apps: Array<{ version: number }>): PackageVersions {
  const single = (major: number) => apps.filter((app) => app.version === major).length === 1;
  return Object.fromEntries(Object.entries(versions).filter(([name]) => single(majorOf(name))));
}

const CORE: Record<number, string[]> = { 1: ['aurelia-framework'], 2: ['@aurelia/runtime-html', '@aurelia/kernel', 'aurelia', '@aurelia/runtime'] };

const named = (versions: PackageVersions, names: string[], major: number): NamedVersion | null => {
  const name = names.find((candidate) => versions[candidate]);
  const found = name ? versions[name] : null;
  return name && found && found.version.split('.')[0] === String(major) ? { name, ...found } : null;
};

/** The app's exact Aurelia version, only when its core package is proven and matches the detected major */
export function aureliaPackageVersion(versions: PackageVersions, major: number | null): NamedVersion | null {
  return major && CORE[major] ? named(versions, CORE[major], major) : null;
}

const PLUGIN_PACKAGES: Record<string, string> = { 'au:dialog': 'dialog', 'au:i18n': 'i18n', 'au:validation': 'validation' };

/** The package version of a built-in plugin row (Dialogs, i18n, Validation), by the detected major */
export function pluginPackageVersion(versions: PackageVersions, pluginId: string, major: number | null): NamedVersion | null {
  const base = PLUGIN_PACKAGES[pluginId];
  if (!base || (major !== 1 && major !== 2)) return null;
  const name = major === 1 ? `aurelia-${base}` : `@aurelia/${base}`;
  const found = versions[name];
  return found ? { name, ...found } : null;
}
