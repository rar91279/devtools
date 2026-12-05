export const WORKSPACE_JSON_PATH = '/.well-known/appspecific/com.chrome.devtools.json';

const MAX_JSON_LENGTH = 16 * 1024;
const MAX_ROOT_LENGTH = 1024;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Only dev servers on this machine may name a folder on it. */
export function isLocalOrigin(origin: string): boolean {
  try {
    const { protocol, hostname } = new URL(origin);
    return /^https?:$/.test(protocol) && (LOOPBACK.has(hostname) || hostname.endsWith('.localhost'));
  } catch {
    return false;
  }
}

function isProjectFolder(root: string): boolean {
  if (root.length > MAX_ROOT_LENGTH || root.startsWith('\\\\') || root.startsWith('//')) return false;
  const drive = /^[A-Za-z]:[\\/]/.test(root);
  if (!drive && !root.startsWith('/')) return false;
  const segments = root.slice(drive ? 3 : 1).split(/[\\/]/).filter(Boolean);
  return segments.length > 0 && !segments.some((segment) => segment === '.' || segment === '..');
}

/** `workspace.root` of a com.chrome.devtools.json file, or null unless it is an absolute project folder. */
export function parseDevtoolsJson(text: string): string | null {
  if (text.length > MAX_JSON_LENGTH) return null;
  try {
    const root = JSON.parse(text)?.workspace?.root;
    return typeof root === 'string' && isProjectFolder(root) ? root : null;
  } catch {
    return null;
  }
}
