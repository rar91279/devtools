import type { ScriptSource } from '../sidebar/source-locator';
import { fetchText } from './editor-link';
import { isLocalOrigin, parseDevtoolsJson, WORKSPACE_JSON_PATH } from './workspace-root';

// The runtime Resource carries `type`; @types/chrome leaves it out
type PageResource = chrome.devtools.inspectedWindow.Resource & { type?: string };

const contentOf = (resource: PageResource) => resource.getContent().then(({ content }) => content ?? null);

export async function pageResources(): Promise<PageResource[]> {
  return typeof chrome?.devtools?.inspectedWindow?.getResources === 'function' ? chrome.devtools.inspectedWindow.getResources() : [];
}

export async function pageScripts(): Promise<ScriptSource[]> {
  return (await pageResources()).filter((resource) => resource.type === 'script' || resource.type === 'document').map((resource) => ({
    url: resource.url,
    document: resource.type === 'document',
    content: () => contentOf(resource),
  }));
}

/** http(s) URLs DevTools lists only as source-mapped originals; the page may still have served a module at that URL */
export async function mappedOriginals(): Promise<string[]> {
  const resources = await pageResources();
  const listed = new Set(resources.filter((resource) => resource.type === 'script').map((resource) => resource.url));
  return [...new Set(resources.filter((resource) => resource.type === 'sm-script' && /^https?:/.test(resource.url) && !listed.has(resource.url)).map((resource) => resource.url))];
}

/** The texts DevTools holds for the resources of any type at `url` (a served script and a source-mapped original can share it) */
export async function resourceContents(url: string): Promise<string[]> {
  const matching = (await pageResources()).filter((entry) => entry.url === url);
  return Promise.all(matching.map(async (entry) => (await contentOf(entry)) ?? ''));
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
