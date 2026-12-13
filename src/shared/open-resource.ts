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
