/** A package version with the URL that proves it: a script DevTools lists, or the package.json a Vite dev server holds (installed) */
export interface PackageVersion { version: string; url: string; installed?: true }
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

/** The address Vite's client stands below, with its `base`; null for another file or another origin */
export function viteClientBase(url: string, origin: string): string | null {
  const base = /^([^?#]*\/)@vite\/client(?=[?#]|$)/.exec(url)?.[1];
  return base?.startsWith(`${origin}/`) ? base : null;
}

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

export interface Library {
  name: string;
  /** Empty when it says nothing new */
  version: string;
  title: string;
  /** Of another version than Aurelia 2, whose packages are released together */
  differs: boolean;
}

export interface Libraries {
  title: string;
  list: Library[];
}

// Aurelia 1 versions each package on its own, so only the libraries a developer picks are listed there
const LIBRARIES_1 = ['aurelia-router', 'aurelia-store', 'aurelia-i18n', 'aurelia-validation', 'aurelia-dialog'];
// They come with every Aurelia 2 app or with the router
const INTERNAL_2 = ['aurelia', ...['kernel', 'metadata', 'platform', 'platform-browser', 'runtime', 'runtime-html', 'template-compiler', 'expression-parser', 'route-recognizer'].map((name) => `@aurelia/${name}`)];

interface NamedPackage { name: string; version: string }

const shortName = (name: string) => name.replace(/^@aurelia\/|^aurelia-/, '');
const mixedMessage = (row: NamedPackage, aurelia: NamedPackage) => `${row.name} is ${row.version}, but Aurelia is ${aurelia.version}`;

const packagesOf = (versions: PackageVersions, major: number, aurelia: NamedVersion | null): NamedPackage[] =>
  Object.entries(versions)
    .filter(([name, { version }]) => name !== aurelia?.name && (major === 1 ? LIBRARIES_1.includes(name) : majorOf(name) === major && (!INTERNAL_2.includes(name) || (!!aurelia && version !== aurelia.version))))
    .map(([name, { version }]) => ({ name, version }))
    .sort((a, b) => shortName(a.name).localeCompare(shortName(b.name)));

/** The proven packages of an app a developer picks; a version stands beside a name only when it is not that of the title */
export function libraries(versions: PackageVersions, major: number, aurelia: NamedVersion | null): Libraries | null {
  const rows = packagesOf(versions, major, aurelia);
  if (!rows.length) return null;
  const common = major === 1 ? null : aurelia?.version ?? (rows.every(({ version }) => version === rows[0].version) ? rows[0].version : null);
  return {
    title: `Libraries (${rows.length})${common && rows.every(({ version }) => version === common) ? `, all ${common}` : ''}`,
    list: rows.map((row) => {
      const differs = major === 2 && !!aurelia && row.version !== aurelia.version;
      return {
        name: shortName(row.name),
        version: row.version === common ? '' : row.version,
        title: differs ? `${mixedMessage(row, aurelia)}. Mixed versions can cause errors.` : `${row.name} ${row.version}`,
        differs,
      };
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

/** What is wrong with each Aurelia 2 package of another version than Aurelia */
export function mixedLibraries(versions: PackageVersions): string[] {
  const aurelia = aureliaPackageVersion(versions, 2);
  return aurelia ? packagesOf(versions, 2, aurelia).filter(({ version }) => version !== aurelia.version).map((row) => mixedMessage(row, aurelia)) : [];
}

/** What the devtools page hands to the agent tools: the exact Aurelia version per major and what is wrong with the other packages */
export interface ProvenAurelia { exact: { 1?: string; 2?: string }; mixed: string[] }

export const provenAurelia = (versions: PackageVersions): ProvenAurelia => ({
  exact: { 1: aureliaPackageVersion(versions, 1)?.version, 2: aureliaPackageVersion(versions, 2)?.version },
  mixed: mixedLibraries(versions),
});

/** The package version of the built-in Dialogs panel, by the detected major */
export function pluginPackageVersion(versions: PackageVersions, pluginId: string, major: number | null): NamedVersion | null {
  if (pluginId !== 'au:dialog' || (major !== 1 && major !== 2)) return null;
  const name = major === 1 ? 'aurelia-dialog' : '@aurelia/dialog';
  const found = versions[name];
  return found ? { name, ...found } : null;
}
