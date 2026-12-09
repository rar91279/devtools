import { INDEX_MAP_ERROR, SourceMap, readDataUrl, sourceMappingUrl } from '../shared/source-map';
import { nameMatches, sourcePath, type SourcePath } from '../shared/editor-link';

export const NOT_FOUND = "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build.";

export interface ScriptSource {
  url: string;
  content(): Promise<string | null>;
}

export interface LocatorDeps {
  scripts(): Promise<ScriptSource[]>;
  fetchText(url: string): Promise<string | null>;
}

export interface GeneratedPosition {
  url: string;
  /** 0-based */
  line: number;
  /** 0-based */
  column: number;
}

/** `url` is the original's URL as DevTools names it in Sources; absent for file paths, which openResource refuses. */
export type LocatedFile = { file: SourcePath; url?: string; line: number; column: number };
export type Located = LocatedFile | { error: string };

export const NO_SOURCE_MAP = 'No source map for';
export const MAP_NOT_LOADED = 'Could not load the source map for';

// DevTools resolves sources like the URL parser (dot segments dropped); Windows paths parse as a one-letter scheme
function originalUrl(source: string, sourceRoot: string, base: string): string | null {
  try {
    const url = new URL(sourceRoot ? `${sourceRoot.replace(/\/?$/, '/')}${source}` : source, base);
    return url.protocol === 'file:' || /^[a-z]:$/i.test(url.protocol) ? null : url.href;
  } catch {
    return null;
  }
}

interface LoadedMap {
  map: SourceMap;
  base: string;
}

const NEEDLE_LENGTH = 400;
// `.$au.ts` is the name the Aurelia Vite plugin gives an `.html` module in a build; the file on disk is the `.html`
const TEMPLATE_SOURCE = /\.(?:html|\$au\.ts)$/;
const pathKey = (path: SourcePath) => ('relative' in path ? path.relative : path.absolute);
const fileName = (url: string) => url.replace(/[?#].*$/, '').split('/').pop() || url;

/** Finds page code in the inspected page's scripts and maps it to original sources; texts and maps are cached per page. */
export class SourceLocator {
  private readonly texts = new Map<string, Promise<string | null>>();
  private readonly maps = new Map<string, Promise<LoadedMap | { error: string }>>();

  constructor(private readonly deps: LocatorDeps) {}

  clear(): void {
    this.texts.clear();
    this.maps.clear();
  }

  async findFunction(text: string): Promise<GeneratedPosition | null> {
    const needle = text.slice(0, NEEDLE_LENGTH);
    for (const script of await this.deps.scripts()) {
      const content = await this.text(script.url, script);
      const offset = content?.indexOf(needle) ?? -1;
      if (!content || offset < 0) continue;
      const before = content.slice(0, offset);
      const line = before.split('\n').length - 1;
      return { url: script.url, line, column: offset - (before.lastIndexOf('\n') + 1) };
    }
    return null;
  }

  async locate(url: string, line: number, column: number): Promise<Located> {
    const loaded = await this.mapFor(url);
    if ('error' in loaded) return loaded;
    const position = loaded.map.originalPositionFor(line, column);
    if (!position?.source) return { error: NOT_FOUND };
    const original = originalUrl(position.source, loaded.map.sourceRoot, loaded.base);
    return { file: sourcePath(position.source, loaded.map.sourceRoot, loaded.base), ...(original && { url: original }), line: position.line, column: position.column };
  }

  async byName(name: string): Promise<SourcePath[]> {
    const found = new Map<string, SourcePath>();
    for (const script of await this.deps.scripts()) {
      const loaded = await this.mapFor(script.url, script);
      if ('error' in loaded) continue;
      for (const source of loaded.map.sources.filter((entry) => nameMatches(entry, name))) {
        const path = sourcePath(source, loaded.map.sourceRoot, loaded.base);
        found.set(JSON.stringify(path), path);
      }
    }
    return [...found.values()];
  }

  /** The component's template among the map sources: the class file's `.html` sibling, else the one `<name>.html`; null rather than a guess. */
  async templateFor(classFile: SourcePath | null, name: string): Promise<LocatedFile | null> {
    const sibling = classFile && pathKey(classFile).replace(/\.[cm]?[jt]sx?$/, '');
    const named = new Map<string, LocatedFile>();
    for (const script of await this.deps.scripts()) {
      const loaded = await this.mapFor(script.url, script);
      if ('error' in loaded) continue;
      for (const source of loaded.map.sources) {
        if (!TEMPLATE_SOURCE.test(source.replace(/[?#].*$/, ''))) continue;
        const file = sourcePath(source, loaded.map.sourceRoot, loaded.base);
        const stem = pathKey(file).replace(TEMPLATE_SOURCE, '');
        const url = originalUrl(source, loaded.map.sourceRoot, loaded.base);
        const located = { file: 'relative' in file ? { relative: `${stem}.html` } : { absolute: `${stem}.html` }, ...(url && { url }), line: 1, column: 1 };
        if (stem === sibling) return located;
        if (stem.split('/').pop() === name) named.set(stem, located);
      }
    }
    return named.size === 1 ? [...named.values()][0] : null;
  }

  private text(url: string, script?: ScriptSource): Promise<string | null> {
    let text = this.texts.get(url);
    if (!text) {
      text = script ? script.content() : this.scriptByUrl(url);
      this.texts.set(url, text);
    }
    return text;
  }

  private async scriptByUrl(url: string): Promise<string | null> {
    const script = (await this.deps.scripts()).find((entry) => entry.url === url);
    return (await script?.content()) ?? this.deps.fetchText(url);
  }

  private mapFor(url: string, script?: ScriptSource): Promise<LoadedMap | { error: string }> {
    let map = this.maps.get(url);
    if (!map) {
      map = this.loadMap(url, script);
      this.maps.set(url, map);
    }
    return map;
  }

  private async loadMap(url: string, script?: ScriptSource): Promise<LoadedMap | { error: string }> {
    const reference = sourceMappingUrl((await this.text(url, script)) ?? '');
    if (!reference) return { error: `${NO_SOURCE_MAP} ${fileName(url)}. Turn on source maps in your build to open the original file.` };
    const inline = readDataUrl(reference);
    const mapUrl = inline === null ? new URL(reference, url).href : url;
    const raw = inline ?? (await this.deps.fetchText(mapUrl));
    try {
      return { map: new SourceMap(JSON.parse(raw ?? '')), base: mapUrl };
    } catch (error) {
      return { error: (error as Error).message === INDEX_MAP_ERROR ? INDEX_MAP_ERROR : `${MAP_NOT_LOADED} ${fileName(url)}.` };
    }
  }
}
