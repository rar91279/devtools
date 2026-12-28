import { resourceUrls } from './open-resource';
import { installedPackageUrls, installedVersion, isViteUrl, packageVersions, provenForApps, singleMajors, viteClientBase, type PackageVersions } from './package-versions';

type Frame = string | null;
/** Evaluates in a frame of the inspected page; the answer is undefined when the frame cannot be read */
export type FrameEval = (frame: Frame, expression: string, done: (result: unknown) => void) => void;

export interface VersionProof {
  /** Exact package versions proven for the frame's app; a frame holding two apps of one major proves nothing for that major */
  read(frame: Frame, apps: Promise<Array<{ version: number }>>): Promise<PackageVersions>;
  /** The address below which the Vite dev server that serves the frame answers; null on any other page */
  viteBase(frame: Frame): Promise<string | null>;
}

/** Proves package versions from an extension page; one per document, because it keeps what it found */
export function createVersionProof(evalIn: FrameEval): VersionProof {
  const proven = new Map<Frame, PackageVersions>();
  /** The version each package.json of a Vite dev server answered with */
  const installed = new Map<string, Promise<string | null>>();
  const evaluate = (frame: Frame, expression: string) => new Promise<unknown>((resolve) => evalIn(frame, expression, resolve));

  async function loadedIn(frame: Frame, urls: string[]): Promise<string[]> {
    if (!urls.length) return [];
    const answer = await evaluate(frame, `${JSON.stringify(urls)}.filter((url) => performance.getEntriesByName(url).length > 0 || [...document.scripts].some((script) => script.src === url))`);
    return Array.isArray(answer) ? answer : [];
  }

  // Asked from the extension page, so the request is none of the page's: not in its Network panel, our Timeline or the Profiler
  async function installedPackages(frame: Frame, viteUrls: string[], majors: number[]): Promise<PackageVersions> {
    const origin = await evaluate(frame, 'location.origin');
    if (typeof origin !== 'string') return {};
    const found = await Promise.all(Object.entries(installedPackageUrls(viteUrls, origin, majors)).map(async ([name, url]): Promise<PackageVersions> => {
      let answer = installed.get(url);
      if (!answer) installed.set(url, (answer = installedVersion(name, url)));
      const version = await answer;
      return version ? { [name]: { version, url, installed: true } } : {};
    }));
    return Object.assign({}, ...found);
  }

  /** A script URL proves a version only when the frame lists it itself, a source-mapped one only on a single-document page; kept per frame once found, read again while none is (source maps load later) and on a Vite dev server (more packages load later) */
  async function frameVersions(frame: Frame): Promise<{ versions: PackageVersions; vite: string[] }> {
    const cached = proven.get(frame);
    if (cached) return { versions: cached, vite: [] };
    const { scripts, mapped, documents } = await resourceUrls();
    // After a reload DevTools lists a Vite file as the source-mapped original of itself
    const viteUrls = [...new Set([...scripts, ...mapped])].filter(isViteUrl);
    const candidates = [...viteUrls, ...scripts.filter((url) => !isViteUrl(url) && Object.keys(packageVersions([url])).length)];
    const loaded = await loadedIn(frame, candidates);
    const single = documents === 1 && !frame;
    const versions = packageVersions([...loaded, ...(single ? mapped : [])]);
    // The page keeps only its first 250 resource entries, so a single document's deps are taken from the DevTools list
    const vite = loaded.some(isViteUrl) ? (single ? viteUrls : loaded.filter(isViteUrl)) : [];
    if (!vite.length && Object.keys(versions).length) proven.set(frame, versions);
    return { versions, vite };
  }

  return {
    async read(frame, appsRead) {
      const [proof, apps] = await Promise.all([frameVersions(frame), appsRead]);
      const fromServer = proof.vite.length ? await installedPackages(frame, proof.vite, singleMajors(apps)) : {};
      return provenForApps({ ...fromServer, ...proof.versions }, apps);
    },
    async viteBase(frame) {
      const [{ scripts, mapped }, origin] = await Promise.all([resourceUrls(), evaluate(frame, 'location.origin')]);
      if (typeof origin !== 'string') return null;
      const [client] = await loadedIn(frame, [...new Set([...scripts, ...mapped])].filter((url) => viteClientBase(url, origin)));
      return client ? viteClientBase(client, origin) : null;
    },
  };
}
