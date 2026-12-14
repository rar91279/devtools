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

/** Aurelia package files, node_modules, jspm_packages and the extension: not the app code that started a call. */
export const FRAMEWORK_URL = /\/(?:@aurelia\/|aurelia-[\w-]+(?:@[^/]+)?\/(?:dist|src)\/|node_modules\/|jspm_packages\/)|^chrome-extension:/;

/** The stack with its first app frame moved to the top, so the code that made the call comes first. */
export function appFrameFirst(stack: string): string {
  const frames = parseStack(stack);
  const at = frames.findIndex(({ site }) => site && !FRAMEWORK_URL.test(site.url));
  const ordered = at > 0 ? [frames[at], ...frames.slice(0, at), ...frames.slice(at + 1)] : frames;
  return ordered.map((frame) => frame.raw).join('\n');
}
