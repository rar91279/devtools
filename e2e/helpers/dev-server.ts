import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';

const FIXTURE_V2 = path.join(__dirname, '..', 'fixtures', 'aurelia-app');

export interface DevServer {
  /** What the stand-in for Vite's /__open-in-editor was asked to open, as path:line:column */
  askedFiles(): Promise<string[]>;
  stop(): void;
}

/** The v2 fixture on a Vite dev server of the test's own. It throws unless the stand-in answers in the place of Vite's /__open-in-editor, so no test can start a real editor. */
export async function startDevServer(port: number): Promise<DevServer> {
  const url = `http://localhost:${port}/`;
  // Its own cache: the config differs from that of a server already on 5173, which would lose its deps
  const server = spawn('bun', ['x', 'vite', '--config', 'vite.e2e.config.ts', '--port', String(port), '--strictPort'], { cwd: FIXTURE_V2, stdio: 'ignore', env: { ...process.env, VITE_CACHE_DIR: 'node_modules/.vite-e2e' } });
  const stop = () => {
    if (!server.pid) return;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    else server.kill();
  };
  const askedFiles = async (): Promise<string[]> => {
    const answer = await fetch(`${url}__open-in-editor`, { signal: AbortSignal.timeout(1000) });
    const { noEditor } = answer.ok ? await answer.json() : { noEditor: null };
    if (!Array.isArray(noEditor)) throw new Error(`The server on ${port} would start a real editor`);
    return noEditor;
  };
  for (let i = 0; i < 120; i++) {
    const up = await fetch(url, { signal: AbortSignal.timeout(1000) }).then((response) => response.ok, () => false);
    if (up) {
      try {
        await askedFiles();
      } catch (error) {
        stop();
        throw error;
      }
      return { askedFiles, stop };
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  stop();
  throw new Error(`Vite dev server on ${port} did not start`);
}
