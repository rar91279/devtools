/** A package version with the URL that proves it: a script DevTools lists, or the package.json a Vite dev server holds (installed) */
export interface PackageVersion { version: string; url: string; installed?: true }
export type PackageVersions = Record<string, PackageVersion>;
/** What the inspected frame loads: the proven versions, and whether a Vite dev server serves it */
export interface PageVersions { versions: PackageVersions; vite: boolean }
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

/** The majors the frame holds exactly one app of; only for these a version can belong to an app */
export const singleMajors = (apps: Array<{ version: number }>): number[] => [1, 2].filter((major) => apps.filter((app) => app.version === major).length === 1);

/** The versions that apply to an app: only for a major the frame holds exactly one app of */
export function provenForApps(versions: PackageVersions, apps: Array<{ version: number }>): PackageVersions {
  const majors = singleMajors(apps);
  return Object.fromEntries(Object.entries(versions).filter(([name]) => majors.includes(majorOf(name))));
}

const CORE: Record<number, string[]> = { 1: ['aurelia-framework'], 2: ['@aurelia/runtime-html', '@aurelia/kernel', 'aurelia', '@aurelia/runtime'] };

// The base path ends before Vite's own path; a pre-bundled dep file is the import path with "/" written as "_"
const VITE_URL = /^(https?:\/\/[^?#]*?\/)(?:@vite\/client(?=[?#]|$)|node_modules\/\.vite[^/]*\/deps\/(?:(@aurelia_[a-z0-9-]+|aurelia(?:-[a-z0-9-]+)?)(?:_[^/?#]*)?\.js)?)/;

// The core packages an app installs itself, asked for when it loads them only through another package
const DIRECT_CORE: Record<number, string[]> = { 1: ['aurelia-framework'], 2: ['@aurelia/runtime-html', 'aurelia'] };

export const isViteUrl = (url: string): boolean => VITE_URL.test(url);

/** Where the Vite dev server of `origin` holds the package.json of each Aurelia package these URLs load, and of the core package */
export function installedPackageUrls(urls: string[], origin: string, majors: number[]): Record<string, string> {
  const matches = urls.map((url) => VITE_URL.exec(url)).filter((match) => match?.[1].startsWith(`${origin}/`)) as RegExpExecArray[];
  if (!matches.length) return {};
  const names = new Set(matches.map((match) => match[2]?.replace('_', '/')).filter((name) => name && known(name)));
  for (const major of majors) {
    if (!CORE[major].some((name) => names.has(name))) DIRECT_CORE[major].forEach((name) => names.add(name));
  }
  return Object.fromEntries([...names].filter((name) => majors.includes(majorOf(name))).map((name) => [name, `${matches[0][1]}node_modules/${name}/package.json`]));
}

const PACKAGE_JSON_MS = 2000;

/** The version in a package.json; null for anything else, such as the index.html a dev server answers unknown paths with */
export async function installedVersion(name: string, url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(PACKAGE_JSON_MS) });
    if (!response.ok || !response.headers.get('Content-Type')?.includes('json')) return null;
    const info = await response.json();
    return info?.name === name && typeof info.version === 'string' && /^\d+\.\d+\.\d+/.test(info.version) ? info.version : null;
  } catch {
    return null;
  }
}

/** Says where an exact version comes from */
export const versionTitle = ({ name, version, url, installed }: NamedVersion): string => (installed ? `Installed: ${name} ${version}` : `From ${name} in ${url}`);

export interface Libraries {
  /** The packages that match Aurelia, or all of them when nothing says they should */
  text: string;
  title: string;
  /** Aurelia 2 packages of another version than Aurelia; its packages are released together */
  mixed: MixedLibrary[];
}

export interface MixedLibrary { text: string; message: string; title: string }

// Aurelia 1 versions each package on its own, so only the libraries a developer picks are listed there
const LIBRARIES_1 = ['aurelia-router', 'aurelia-store', 'aurelia-i18n', 'aurelia-validation', 'aurelia-dialog'];
const LISTED = 2;

/** The proven packages of an app besides the one its version comes from */
export function libraries(versions: PackageVersions, major: number, aurelia: NamedVersion | null): Libraries | null {
  const rows = Object.entries(versions)
    .filter(([name]) => name !== aurelia?.name && (major === 1 ? LIBRARIES_1.includes(name) : majorOf(name) === major))
    .map(([name, { version }]) => ({ name, version, text: `${name.replace(/^@aurelia\/|^aurelia-/, '')} ${version}` }))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!rows.length) return null;
  const differs = (version: string) => major === 2 && !!aurelia && version !== aurelia.version;
  const mixed = rows.filter((row) => differs(row.version));
  const rest = rows.filter((row) => !differs(row.version));
  const same = rest.length > LISTED && rest.every((row) => row.version === rest[0].version);
  return {
    text: same ? `${rest.length} packages, ${mixed.length ? '' : 'all '}${rest[0].version}` : rest.map((row) => row.text).join(' · '),
    title: rest.map((row) => `${row.name} ${row.version}`).join('\n'),
    mixed: mixed.map((row) => {
      const message = `${row.name} is ${row.version}, but Aurelia is ${aurelia!.version}`;
      return { text: `${row.text} differs`, message, title: `${message}. Mixed versions can cause errors.` };
    }),
  };
}

const named = (versions: PackageVersions, names: string[], major: number): NamedVersion | null => {
  const name = names.find((candidate) => versions[candidate]);
  const found = name ? versions[name] : null;
  return name && found && found.version.split('.')[0] === String(major) ? { name, ...found } : null;
};

/** The app's exact Aurelia version, only when its core package is proven and matches the detected major */
export function aureliaPackageVersion(versions: PackageVersions, major: number | null): NamedVersion | null {
  return major && CORE[major] ? named(versions, CORE[major], major) : null;
}

/** The Aurelia 2 packages of another version than Aurelia */
export const mixedLibraries = (versions: PackageVersions): MixedLibrary[] => libraries(versions, 2, aureliaPackageVersion(versions, 2))?.mixed ?? [];

const PLUGIN_PACKAGES: Record<string, string> = { 'au:dialog': 'dialog', 'au:i18n': 'i18n', 'au:validation': 'validation' };

/** The package version of a built-in plugin row (Dialogs, i18n, Validation), by the detected major */
export function pluginPackageVersion(versions: PackageVersions, pluginId: string, major: number | null): NamedVersion | null {
  const base = PLUGIN_PACKAGES[pluginId];
  if (!base || (major !== 1 && major !== 2)) return null;
  const name = major === 1 ? `aurelia-${base}` : `@aurelia/${base}`;
  const found = versions[name];
  return found ? { name, ...found } : null;
}
