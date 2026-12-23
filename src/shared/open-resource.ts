import type { ScriptSource } from '../sidebar/source-locator';
import { fetchText } from './editor-link';
import { isLocalOrigin, parseDevtoolsJson, WORKSPACE_JSON_PATH } from './workspace-root';

// The runtime Resource carries `type`; @types/chrome leaves it out
type PageResource = chrome.devtools.inspectedWindow.Resource & { type?: string };

export function pageScripts(): Promise<ScriptSource[]> {
  return new Promise((resolve) => {
    const getResources = chrome?.devtools?.inspectedWindow?.getResources;
    if (typeof getResources !== 'function') return resolve([]);
    getResources((resources: PageResource[]) => resolve(resources.filter((resource) => resource.type === 'script' || resource.type === 'document').map((resource) => ({
      url: resource.url,
      document: resource.type === 'document',
      content: () => new Promise<string | null>((done) => resource.getContent((content) => done(content ?? null))),
    }))));
  });
}

/** http(s) URLs DevTools lists only as source-mapped originals; the page may still have served a module at that URL */
export function mappedOriginals(): Promise<string[]> {
  return new Promise((resolve) => {
    const getResources = chrome?.devtools?.inspectedWindow?.getResources;
    if (typeof getResources !== 'function') return resolve([]);
    getResources((resources: PageResource[]) => {
      const listed = new Set(resources.filter((resource) => resource.type === 'script').map((resource) => resource.url));
      resolve([...new Set(resources.filter((resource) => resource.type === 'sm-script' && /^https?:/.test(resource.url) && !listed.has(resource.url)).map((resource) => resource.url))]);
    });
  });
}

export interface ResourceUrls { scripts: string[]; mapped: string[]; documents: number }

/** URLs of the served scripts and their source-mapped originals, and how many documents the page has; no content is read */
export function resourceUrls(): Promise<ResourceUrls> {
  return new Promise((resolve) => {
    const getResources = chrome?.devtools?.inspectedWindow?.getResources;
    if (typeof getResources !== 'function') return resolve({ scripts: [], mapped: [], documents: 0 });
    getResources((resources: PageResource[]) => {
      const urls = (type: string) => resources.filter((resource) => resource.type === type).map((resource) => resource.url);
      resolve({ scripts: urls('script'), mapped: urls('sm-script'), documents: urls('document').length });
    });
  });
}

/** The texts DevTools holds for the resources of any type at `url` (a served script and a source-mapped original can share it) */
export function resourceContents(url: string): Promise<string[]> {
  return new Promise((resolve) => {
    const getResources = chrome?.devtools?.inspectedWindow?.getResources;
    if (typeof getResources !== 'function') return resolve([]);
    getResources((resources: PageResource[]) => {
      const matching = resources.filter((entry) => entry.url === url);
      void Promise.all(matching.map((entry) => new Promise<string>((done) => entry.getContent((content) => done(content ?? ''))))).then(resolve);
    });
  });
}

// openResource takes 0-based positions; older Chrome calls back without a status
export function openResource(url: string, line: number, column: number): Promise<boolean> {
  const open = chrome?.devtools?.panels?.openResource;
  if (typeof open !== 'function') return Promise.resolve(false);
  return new Promise((resolve) => open(url, Math.max(0, line), Math.max(0, column), (status?: { isError?: boolean }) => resolve(!status?.isError)));
}

/** The folder a local dev server publishes in com.chrome.devtools.json, read once per origin until cleared on navigation. */
export function createWorkspaceRoots() {
  const roots = new Map<string, Promise<string | null>>();
  return {
    detect(origin: unknown): Promise<string | null> {
      if (typeof origin !== 'string' || !isLocalOrigin(origin)) return Promise.resolve(null);
      let root = roots.get(origin);
      if (!root) {
        root = fetchText(origin + WORKSPACE_JSON_PATH).then((text) => (text === null ? null : parseDevtoolsJson(text)));
        roots.set(origin, root);
      }
      return root;
    },
    clear: () => roots.clear(),
  };
}
