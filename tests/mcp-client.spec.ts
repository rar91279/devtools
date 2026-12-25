import { afterEach, describe, expect, it } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clientProblem, startClient, type McpClient } from '../e2e/helpers/mcp-client';

const FAKE_SERVER = `
let buffer = '';
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\\n');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  const lines = buffer.split('\\n');
  buffer = lines.pop();
  for (const { id, method, params } of lines.map((line) => JSON.parse(line))) {
    if (method === 'initialize') send({ id, result: { serverInfo: { name: 'fake' } } });
    if (method === 'tools/list') send({ id, result: { tools: [{ name: 'open_devtools' }] } });
    if (method !== 'tools/call') continue;
    if (params.name === 'die') process.exit(3);
    if (params.name === 'silent') continue;
    send({ method: 'notifications/message', params: {} });
    const text = params.name === 'flags' ? process.argv.slice(2).join(' ') : 'echo ' + JSON.stringify(params.arguments);
    send({ id, result: { isError: params.name === 'fail', content: [{ type: 'text', text }] } });
  }
});
process.stdin.on('end', () => process.exit(0));
`;

describe('mcp client helper', () => {
  const folder = mkdtempSync(join(tmpdir(), 'au-mcp-unit-'));
  const script = join(folder, 'fake.cjs');
  writeFileSync(script, FAKE_SERVER);
  const command = [process.execPath, script];
  let client: McpClient | undefined;

  afterEach(async () => {
    await client?.stop();
    client = undefined;
  });

  it('lists the tools and answers calls with their text', async () => {
    client = await startClient(['--headless'], command);
    expect(await client.toolNames()).toEqual(['open_devtools']);
    expect(await client.call('take_snapshot', { pageId: 1 })).toBe('echo {"pageId":1}');
  });

  it('always turns off usage statistics and CrUX', async () => {
    client = await startClient(['--headless'], command);
    expect(await client.call('flags')).toBe('--no-usage-statistics --no-performance-crux --headless');
  });

  it('rejects with the text of a failed tool', async () => {
    client = await startClient([], command);
    const error = await client.call('fail', { a: 1 }).catch((e: Error) => e.message);
    expect(error).toBe('fail: echo {"a":1}');
  });

  it('rejects the open call when the client exits, and stop still works', async () => {
    client = await startClient([], command);
    const error = await client.call('die').catch((e: Error) => e.message);
    expect(error).toContain('exited with code 3');
    expect(await client.call('take_snapshot').catch((e: Error) => e.message)).toContain('exited with code 3');
  });

  it('rejects a call without an answer after its time limit', async () => {
    client = await startClient([], command);
    const error = await client.call('silent', {}, 100).catch((e: Error) => e.message);
    expect(error).toBe('silent: no answer within 100 ms');
  });

  it('names why the client cannot be fetched, and nothing when it can', async () => {
    const offline = join(folder, 'offline.cjs');
    writeFileSync(offline, `console.error('npm error code ENOTFOUND'); console.error('npm error network request failed'); process.exit(1);`);
    expect(await clientProblem([process.execPath, offline])).toBe('chrome-devtools-mcp@1.17.0 cannot be fetched: npm error code ENOTFOUND');
    const online = join(folder, 'online.cjs');
    writeFileSync(online, `console.log('1.17.0');`);
    expect(await clientProblem([process.execPath, online])).toBeUndefined();
    rmSync(folder, { recursive: true, force: true });
  });
});
