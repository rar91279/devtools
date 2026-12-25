import { spawn, spawnSync, type ChildProcess } from 'child_process';

// The real chrome-devtools-mcp over stdio, fetched by npx: never a dependency of the extension

export const CLIENT = 'chrome-devtools-mcp@1.17.0';
const WINDOWS = process.platform === 'win32';
// npx is a .cmd file on Windows, which spawn starts only through cmd
const COMMAND = [...(WINDOWS ? ['cmd', '/c'] : []), 'npx', '-y', CLIENT];
const PRIVATE_FLAGS = ['--no-usage-statistics', '--no-performance-crux'];

export type McpClient = {
  toolNames: () => Promise<string[]>;
  /** The text of the tool's answer; rejects with that text when the tool failed */
  call: (name: string, args?: Record<string, unknown>, ms?: number) => Promise<string>;
  /** Ends the client, and with it a browser it started */
  stop: () => Promise<void>;
};

const run = ([file, ...args]: string[], flags: string[]) => spawn(file, [...args, ...flags], {
  env: { ...process.env, CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS: '1' },
  windowsHide: true,
  detached: !WINDOWS,
});

function killTree(child: ChildProcess): void {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
  if (WINDOWS) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
  else process.kill(-child.pid, 'SIGKILL');
}

/** Why the client cannot be fetched (offline, no npx), as the reason to skip a test */
export async function clientProblem(command = COMMAND): Promise<string | undefined> {
  const child = run(command, ['--version']);
  let errors = '';
  child.stderr.on('data', (chunk) => (errors += chunk));
  child.stdout.resume();
  const timer = setTimeout(() => {
    errors = 'no answer within 90 s';
    killTree(child);
  }, 90_000);
  const code = await new Promise<number | null>((resolve) => {
    child.on('error', (error) => {
      errors = error.message;
      resolve(null);
    });
    child.on('close', resolve);
  });
  clearTimeout(timer);
  return code === 0 ? undefined : `${CLIENT} cannot be fetched: ${errors.trim().split('\n')[0].trim() || `npx exited with code ${code}`}`;
}

export async function startClient(flags: string[], command = COMMAND): Promise<McpClient> {
  const child = run(command, [...PRIVATE_FLAGS, ...flags]);
  const pending = new Map<number, { resolve: (result: any) => void; reject: (error: Error) => void }>();
  let id = 0;
  let buffer = '';
  let errors = '';
  let ended: Error | undefined;
  const end = (reason: string) => {
    ended ??= new Error(`${CLIENT} ${reason} ${errors.slice(-2000)}`.trim());
    pending.forEach(({ reject }) => reject(ended!));
    pending.clear();
  };
  const closed = new Promise<void>((resolve) => {
    child.on('error', (error) => (end(error.message), resolve()));
    child.on('close', (code) => (end(`exited with code ${code}`), resolve()));
  });
  child.stdin.on('error', () => undefined);
  child.stderr.on('data', (chunk) => (errors += chunk));
  child.stdout.setEncoding('utf8').on('data', (chunk) => {
    const lines = (buffer + chunk).split('\n');
    buffer = lines.pop()!;
    for (const line of lines.filter((l) => l.startsWith('{'))) {
      const message = JSON.parse(line);
      const waiting = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) waiting?.reject(new Error(message.error.message));
      else waiting?.resolve(message.result);
    }
  });

  const send = (message: Record<string, unknown>) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const request = (method: string, params: Record<string, unknown>, label = method, ms = 60_000) => new Promise<any>((resolve, reject) => {
    if (ended) return reject(ended);
    const own = ++id;
    const timer = setTimeout(() => {
      pending.delete(own);
      reject(new Error(`${label}: no answer within ${ms} ms`));
    }, ms);
    pending.set(own, {
      resolve: (result) => (clearTimeout(timer), resolve(result)),
      reject: (error) => (clearTimeout(timer), reject(error)),
    });
    send({ id: own, method, params });
  });

  const stop = async () => {
    child.stdin.end();
    // The client closes a browser it started and gives up after 5 s itself
    const timer = setTimeout(() => killTree(child), 8_000);
    await closed;
    clearTimeout(timer);
  };

  try {
    await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } });
    send({ method: 'notifications/initialized' });
  } catch (error) {
    await stop();
    throw error;
  }

  return {
    toolNames: async () => (await request('tools/list', {})).tools.map((tool: { name: string }) => tool.name),
    call: async (name, args = {}, ms) => {
      const result = await request('tools/call', { name, arguments: args }, name, ms);
      const text = result.content.map((part: { text?: string }) => part.text ?? '').join('\n');
      if (result.isError) throw new Error(`${name}: ${text}`);
      return text;
    },
    stop,
  };
}
