import { INDEX_MAP_ERROR, SourceMap, readDataUrl, sourceMappingUrl, type RawSourceMap } from '../shared/source-map';
import { nameMatches, sourcePath, type SourcePath } from '../shared/editor-link';
import { couldNot } from '../shared/sentences';

export const NOT_FOUND = couldNot("find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build.");

/** What `loaded` of `LocatorDeps` asks the page */
export const PAGE_LOADED = "document.readyState === 'complete'";

export interface ScriptSource {
  url: string;
  /** The page's HTML, whose code is in its inline `<script>` blocks */
  document?: boolean;
  content(): Promise<string | null>;
}

/** A script requested by the extension: its text and its `SourceMap` (or `X-SourceMap`) response header */
export interface FetchedScript {
  text: string | null;
  sourceMap: string | null;
}

export interface LocatorDeps {
  scripts(): Promise<ScriptSource[]>;
  /** Source-mapped original URLs that may hide a served module of the same URL (a Vite dev server after a reload) */
  originals?(): Promise<string[]>;
  /** False while the page loads: its scripts can still get another text, so a look that led nowhere does not count */
  loaded?(): Promise<boolean>;
  fetchText(url: string): Promise<string | null>;
  fetchScript(url: string): Promise<FetchedScript>;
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
export const MAP_NOT_LOADED = couldNot('load the source map for');

export const hasNoSourceMap = (located: Located): boolean => 'error' in located && located.error.startsWith(NO_SOURCE_MAP);

/** The original's URL, else its path as one */
export const originalUrlOf = (located: LocatedFile): string => located.url ?? `/${pathKey(located.file)}`;

const pathKey = (path: SourcePath) => ('relative' in path ? path.relative : path.absolute);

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

/** An inline `<script>` block: where its text starts in the HTML, 0-based */
interface InlineBlock {
  line: number;
  column: number;
  text: string;
}

function positionOf(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  return { line: before.split('\n').length - 1, column: offset - (before.lastIndexOf('\n') + 1) };
}

function inlineBlocks(html: string): InlineBlock[] {
  const blocks: InlineBlock[] = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=/i.test(match[1])) continue;
    blocks.push({ ...positionOf(html, match.index + '<script'.length + match[1].length + 1), text: match[2] });
  }
  return blocks;
}

const NEEDLE_LENGTH = 400;
// `.$au.ts` is the name the Aurelia Vite plugin gives an `.html` module in a build; the file on disk is the `.html`
const TEMPLATE_SOURCE = /\.(?:html|\$au\.ts)$/;
const fileName = (url: string) => url.replace(/[?#].*$/, '').split('/').pop() || url;

/** Finds page code in the inspected page's scripts and maps it to original sources; texts and maps are cached per page. */
export class SourceLocator {
  private readonly texts = new Map<string, Promise<string | null>>();
  private readonly maps = new Map<string, Promise<LoadedMap | { error: string }>>();
  private readonly headers = new Map<string, Promise<string | null>>();
  private round = 0;
  /** The starts of the texts whose second look led to no file, and the addresses of the scripts then */
  private readonly fruitless = new Set<string>();
  private fruitlessIn = '';

  constructor(private readonly deps: LocatorDeps) {}

  clear(): void {
    this.lookAgain();
    this.dropKept();
  }

  /** After the reload of a frame: the texts stay, and a click may read them anew once more */
  lookAgain(): void {
    this.fruitless.clear();
  }

  private dropKept(): void {
    this.round++;
    this.texts.clear();
    this.maps.clear();
    this.headers.clear();
  }

  /**
   * For a click: reads the scripts of the page anew and looks once more when the kept ones do not lead to a file. For a moment after a reload DevTools can give the text of the source instead of the served one.
   * A second look that led to no file is not repeated for the same code until a reload or another script.
   */
  async findFunction(text: string): Promise<GeneratedPosition | null> {
    const { round } = this;
    const found = await this.findInKept(text);
    if (await this.leadsToFile(found)) return found;
    const [scripts, loaded] = await Promise.all([this.deps.scripts(), this.deps.loaded?.() ?? true]);
    const addresses = scripts.map(({ url }) => url).join('\n');
    const needle = text.slice(0, NEEDLE_LENGTH);
    // Two clicks at once share the second look
    if (round !== this.round) return this.findInKept(text);
    if (addresses === this.fruitlessIn && this.fruitless.has(needle)) return found;
    this.dropKept();
    const looked = this.round;
    const again = await this.findInKept(text);
    if (!(await this.leadsToFile(again)) && loaded && looked === this.round) {
      if (addresses !== this.fruitlessIn) this.fruitless.clear();
      this.fruitlessIn = addresses;
      this.fruitless.add(needle);
    }
    return again;
  }

  private async leadsToFile(found: GeneratedPosition | null): Promise<boolean> {
    return !!found && 'file' in (await this.locate(found.url, found.line, found.column));
  }

  async findInKept(text: string): Promise<GeneratedPosition | null> {
    const needle = text.slice(0, NEEDLE_LENGTH);
    // The page's HTML last: most code is in script files, and it spares reading the HTML
    const scripts = await this.deps.scripts();
    let found: GeneratedPosition | null = null;
    for (const script of [...scripts.filter((entry) => !entry.document), ...scripts.filter((entry) => entry.document)]) {
      const content = await this.text(script.url, script);
      const offset = content?.indexOf(needle) ?? -1;
      if (!content || offset < 0) continue;
      // Two copies (a short hook shared by two classes) could open the wrong file; the caller falls back instead
      if (found || content.indexOf(needle, offset + 1) >= 0) return null;
      found = { url: script.url, ...positionOf(content, offset) };
    }
    return found ?? this.findInOriginals(needle);
  }

  // DevTools keeps one resource per URL, so a dev module whose map points at its own URL can be listed only as the original
  private async findInOriginals(needle: string): Promise<GeneratedPosition | null> {
    const urls = (await this.deps.originals?.()) ?? [];
    // A missing original often comes back as the SPA's index.html; keep null instead of holding a copy per URL
    const served = (url: string) => this.fetchScript(url).then(({ text }) => (text?.trimStart().startsWith('<') ? null : text));
    const contents = await Promise.all(urls.map((url) => this.text(url, { url, content: () => served(url) })));
    let found: GeneratedPosition | null = null;
    for (const [index, content] of contents.entries()) {
      const offset = content?.indexOf(needle) ?? -1;
      if (!content || offset < 0) continue;
      if (found || content.indexOf(needle, offset + 1) >= 0) return null;
      found = { url: urls[index], ...positionOf(content, offset) };
    }
    return found;
  }

  async locate(url: string, line: number, column: number): Promise<Located> {
    const cached = this.maps.get(url);
    if (cached) return this.mapPosition(await cached, line, column);
    const page = (await this.deps.scripts()).find((entry) => entry.url === url);
    if (page?.document) {
      const block = (await this.blocks(page)).filter((entry) => entry.line < line || (entry.line === line && entry.column <= column)).pop();
      if (!block) return { error: NOT_FOUND };
      return this.mapPosition(await this.blockMap(url, block), line - block.line, line === block.line ? column - block.column : column);
    }
    return this.mapPosition(await this.mapFor(url, page), line, column);
  }

  private mapPosition(loaded: LoadedMap | { error: string }, line: number, column: number): Located {
    if ('error' in loaded) return loaded;
    const position = loaded.map.originalPositionFor(line, column);
    if (!position?.source) return { error: NOT_FOUND };
    const original = originalUrl(position.source, loaded.map.sourceRoot, loaded.base);
    return { file: sourcePath(position.source, loaded.map.sourceRoot, loaded.base), ...(original && { url: original }), line: position.line, column: position.column };
  }

  async byName(name: string): Promise<SourcePath[]> {
    const found = new Map<string, SourcePath>();
    for (const loaded of await this.allMaps()) {
      for (const source of loaded.map.sources.filter((entry): entry is string => typeof entry === 'string' && nameMatches(entry, name))) {
        const path = sourcePath(source, loaded.map.sourceRoot, loaded.base);
        found.set(JSON.stringify(path), path);
      }
    }
    return [...found.values()];
  }

  /** The script files under a path, as component names folded like the name search (`UserCard.ts` → `usercard`); null when no map loads. */
  // shortcut: by file name only, so `@customElement('x') class Y` in y.ts is found only when the file is x.ts; per-definition files cost a scan of every script
  async sourcesMatching(text: string): Promise<Set<string> | null> {
    const maps = await this.allMaps();
    if (!maps.length) return null;
    const needle = text.replace(/\\/g, '/').toLowerCase();
    const names = new Set<string>();
    for (const loaded of maps) {
      for (const source of loaded.map.sources) {
        if (typeof source !== 'string') continue;
        const path = pathKey(sourcePath(source, loaded.map.sourceRoot, loaded.base)).toLowerCase();
        const [, folder, file] = /(?:([^/]+)\/)?([^/]+)\.[cm]?[jt]sx?$/.exec(path) ?? [];
        const stem = file === 'index' ? folder : file;
        if (stem && path.includes(needle)) names.add(stem.replace(/-/g, ''));
      }
    }
    return names;
  }

  /** The component's template among the map sources: the class file's `.html` sibling, else the one `<name>.html`; null rather than a guess. */
  async templateFor(classFile: SourcePath | null, name: string): Promise<LocatedFile | null> {
    const sibling = classFile && pathKey(classFile).replace(/\.[cm]?[jt]sx?$/, '');
    const named = new Map<string, LocatedFile>();
    for (const loaded of await this.allMaps()) {
      for (const source of loaded.map.sources) {
        if (typeof source !== 'string' || !TEMPLATE_SOURCE.test(source.replace(/[?#].*$/, ''))) continue;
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

  private async allMaps(): Promise<LoadedMap[]> {
    const all: LoadedMap[] = [];
    for (const script of await this.deps.scripts()) {
      const loaded = script.document
        ? await Promise.all((await this.blocks(script)).map((block) => this.blockMap(script.url, block)))
        : [await this.mapFor(script.url, script)];
      for (const entry of loaded) if (!('error' in entry)) all.push(entry);
    }
    return all;
  }

  private async blocks(page: ScriptSource): Promise<InlineBlock[]> {
    return inlineBlocks((await this.text(page.url, page)) ?? '');
  }

  private blockMap(url: string, block: InlineBlock): Promise<LoadedMap | { error: string }> {
    const key = `${url}#${block.line}:${block.column}`;
    let map = this.maps.get(key);
    if (!map) {
      map = this.loadMap(url, block.text, false);
      this.maps.set(key, map);
    }
    return map;
  }

  /** Keeps only the header, so a fetched script body is held once, in `texts` */
  private fetchScript(url: string): Promise<FetchedScript> {
    const response = this.deps.fetchScript(url);
    this.headers.set(url, response.then((entry) => entry.sourceMap));
    return response;
  }

  private sourceMapHeader(url: string): Promise<string | null> {
    return this.headers.get(url) ?? this.fetchScript(url).then((entry) => entry.sourceMap);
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
    return (await script?.content()) ?? (await this.fetchScript(url)).text;
  }

  private mapFor(url: string, script?: ScriptSource): Promise<LoadedMap | { error: string }> {
    let map = this.maps.get(url);
    if (!map) {
      map = this.text(url, script).then((text) => this.loadMap(url, text, true));
      this.maps.set(url, map);
    }
    return map;
  }

  /** The comment first; only a script without one is requested, once, for its header */
  private async loadMap(url: string, text: string | null, header: boolean): Promise<LoadedMap | { error: string }> {
    const reference = sourceMappingUrl(text ?? '') ?? (header ? await this.sourceMapHeader(url) : null);
    // Without its text nobody knows whether the script has one
    if (!reference && text === null) return { error: `${MAP_NOT_LOADED} ${fileName(url)}.` };
    if (!reference) return { error: `${NO_SOURCE_MAP} ${fileName(url)}. Turn on source maps in your build to open the original file.` };
    try {
      // Inside the try: a malformed reference must fail this script only, not every later lookup through a rejected cache entry
      const inline = readDataUrl(reference);
      const mapUrl = inline === null ? new URL(reference, url).href : url;
      const raw = inline ?? (await this.deps.fetchText(mapUrl));
      const json = JSON.parse(raw ?? '') as RawSourceMap;
      await this.loadSections(json, mapUrl);
      return { map: new SourceMap(json), base: mapUrl };
    } catch (error) {
      return { error: (error as Error).message === INDEX_MAP_ERROR ? INDEX_MAP_ERROR : `${MAP_NOT_LOADED} ${fileName(url)}.` };
    }
  }

  // shortcut: a section's sources resolve against the index map, not the section's url; fine while both sit in one folder
  private async loadSections(json: RawSourceMap, mapUrl: string): Promise<void> {
    await Promise.all((json.sections ?? []).filter((section) => !section.map && section.url).map(async (section) => {
      try {
        section.map = JSON.parse((await this.deps.fetchText(new URL(section.url!, mapUrl).href)) ?? '');
      } catch {
        throw new Error(INDEX_MAP_ERROR);
      }
    }));
  }
}
