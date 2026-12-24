export const AURELIA_HOME_URL = 'https://aurelia.io';
export const AURELIA_DOCS_URL = 'https://docs.aurelia.io';
export const AURELIA_1_DOCS_URL = 'https://aurelia.io/docs';

// Only the hosts Aurelia 2 (docs.aurelia.io) and Aurelia 1 (aurelia.io/docs) print, and only as a URL of its own
const DOCS_URL = /(?<![^\s('"<>])https:\/\/(?:docs\.aurelia\.io|aurelia\.io\/docs)(?=[/#?\s)'"<>]|$)[^\s)'"<>]*/;

export function findAureliaDocsUrl(text: string): string | undefined {
  return DOCS_URL.exec(text)?.[0];
}

export function isAureliaDocsUrl(url: unknown): url is string {
  return typeof url === 'string' && findAureliaDocsUrl(url) === url;
}
