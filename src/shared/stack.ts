import type { SourceSite } from './types';

export interface StackFrame { fn: string | null; site: SourceSite | null; raw: string }

const LOCATION = /^([a-z][\w+.-]*:\/\/[^\s()]+):(\d+):(\d+)$/i;

function frameOf(raw: string): StackFrame {
  const body = raw.slice(3).replace(/^async /, '');
  const open = body.indexOf(' (');
  const hasName = open > 0 && body.endsWith(')');
  const name = hasName ? body.slice(0, open) : null;
  const match = LOCATION.exec(hasName ? body.slice(open + 2, -1) : body);
  const site = match ? { url: match[1], line: Number(match[2]), column: Number(match[3]) } : null;
  return { fn: name, site, raw };
}

/** Frames of a V8 stack (`at fn (url:line:col)`, `at url:line:col`); frames without a URL keep `site: null`. */
export function parseStack(stack: string | undefined): StackFrame[] {
  return String(stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at '))
    .map(frameOf);
}

/** Aurelia package files (also a linked `aurelia…/packages/<name>/` checkout), node_modules, jspm_packages and the extension: not the app code that started a call. */
export const FRAMEWORK_URL = /\/(?:@aurelia\/|aurelia-[\w-]+(?:@[^/]+)?\/(?:dist|src)\/|aurelia[\w-]*\/packages\/[\w-]+\/(?:dist|src)\/|node_modules\/|jspm_packages\/)|^chrome-extension:/;

/** The first stack frame in app code: frames of the hook (eval, no URL), Aurelia packages and node_modules are skipped. */
export const appFrame = (stack: string | undefined, ownUrl?: string): StackFrame | undefined =>
  parseStack(stack).find(({ site }) => site && site.url !== ownUrl && !FRAMEWORK_URL.test(site.url));

/** The app frame that set `key`, looked for behind Aurelia's setter, which V8 names `set [as key]`: a bundle holds the observers in the app's own file. Only `notify` and `setValue` may stand before that setter: further down it belongs to the source of a binding, which can have the same name. */
export function writerFrame(stack: string | undefined, key: string): StackFrame | undefined {
  const [before, after] = (stack ?? '').split(`[as ${key}]`);
  return before.split('\n').length > 3 ? undefined : appFrame(after);
}

const AREAS: Array<[RegExp, string]> = [
  [/^router/, 'router'],
  [/^(?:runtime-html|template-compiler|templating|templating-resources)$/, 'templating'],
  [/^(?:runtime|expression-parser|binding|templating-binding)$/, 'binding'],
  [/^(?:kernel|dependency-injection)$/, 'DI'],
];

/** The part of Aurelia a framework file belongs to (router, templating, binding, DI), from its package name; null when the URL names none. */
export function frameworkArea(url: string): string | null {
  const name = /aurelia[\w-]*\/packages\/([\w-]+)\//.exec(url)?.[1] ?? /(?:@aurelia\/|\/aurelia-)([\w-]+)/.exec(url)?.[1];
  return (name && AREAS.find(([test]) => test.test(name))?.[1]) || null;
}

export const siteKey = (site: SourceSite): string => `${site.url}:${site.line}:${site.column}`;

/** The stack with its first app frame moved to the top, so the code that made the call comes first. */
export function appFrameFirst(stack: string): string {
  const frames = parseStack(stack);
  const at = frames.findIndex(({ site }) => site && !FRAMEWORK_URL.test(site.url));
  const ordered = at > 0 ? [frames[at], ...frames.slice(0, at), ...frames.slice(at + 1)] : frames;
  return ordered.map((frame) => frame.raw).join('\n');
}
