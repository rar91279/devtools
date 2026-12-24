export const AURELIA_HOME_URL = 'https://aurelia.io';
export const AURELIA_DOCS_URL = 'https://docs.aurelia.io';
export const AURELIA_1_DOCS_URL = 'https://aurelia.io/docs';
export const AURELIA_REPO_URL = 'https://github.com/aurelia/aurelia';
export const AURELIA_1_REPO_URL = 'https://github.com/aurelia/framework';
export const AURELIA_COMMUNITY_URL = 'https://discourse.aurelia.io';

// Only the hosts Aurelia 2 (docs.aurelia.io) and Aurelia 1 (aurelia.io/docs) print, and only as a URL of its own
const DOCS_URL = /(?<![^\s('"<>])https:\/\/(?:docs\.aurelia\.io|aurelia\.io\/docs)(?=[/#?\s)'"<>]|$)[^\s)'"<>]*/;

export function findAureliaDocsUrl(text: string): string | undefined {
  return DOCS_URL.exec(text)?.[0];
}

export function isAureliaDocsUrl(url: unknown): url is string {
  return typeof url === 'string' && findAureliaDocsUrl(url) === url;
}
