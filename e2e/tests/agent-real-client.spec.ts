import { chromium, expect, test } from '@playwright/test';
import path from 'path';
import { launchWithDevTools } from '../helpers/devtools-cdp';
import { clientProblem, startClient, type McpClient } from '../helpers/mcp-client';

// The published chrome-devtools-mcp opens DevTools itself, which loads the extension's devtools page and with it our tools

const EXTENSION = path.join(__dirname, '..', '..', 'dist');
const TOOLS = '--categoryExperimentalThirdParty=true';
const pageId = 1;

async function openAndRead(client: McpClient, url: string, version: number) {
  await client.call('navigate_page', { pageId, type: 'url', url });
  expect(await client.call('list_3p_developer_tools', { pageId })).not.toContain('aurelia_issues');
  expect(await client.call('open_devtools', { pageId })).toContain('DevTools window opened successfully');
  await expect.poll(() => client.call('list_3p_developer_tools', { pageId }), { timeout: 10_000 }).toContain('name="aurelia_component_tree"');
  expect(await client.call('list_3p_developer_tools', { pageId })).toContain('Aurelia DevTools:');

  const tree = () => client.call('execute_3p_developer_tool', { pageId, toolName: 'aurelia_component_tree', params: '{"depth":0}' });
  const root = { version, components: [{ id: expect.stringMatching(/^aui-\d+$/), name: 'app', kind: 'custom-element' }] };
  const json = (text: string) => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  expect(json(await tree())).toMatchObject(root);

  await client.call('navigate_page', { pageId, type: 'reload' });
  await expect.poll(async () => json(await tree().catch(() => '{}')), { timeout: 10_000 }).toMatchObject(root);

  // the page goes 100 ms after this answer
  const profiler = async (params: object) => json(await client.call('execute_3p_developer_tool', { pageId, toolName: 'aurelia_profiler', params: JSON.stringify(params) }).catch(() => '{}'));
  expect((await profiler({ action: 'start', reload: true })).note).toContain('The page reloads now');
  await expect.poll(async () => (await profiler({ action: 'status' })).activities ?? 0, { timeout: 10_000 }).toBeGreaterThan(0);
  expect((await profiler({ action: 'stop', component: 'app' })).startup.steps.length).toBeGreaterThan(0);
}

test.describe('Agent tools through the real chrome-devtools-mcp', () => {
  test.beforeAll(async () => {
    test.setTimeout(100_000);
    const problem = await clientProblem();
    test.skip(!!problem, problem);
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`client attached to a browser with the extension opens DevTools and reads Aurelia ${version}`, async () => {
      test.setTimeout(60_000);
      const { context, port } = await launchWithDevTools({ autoOpen: false });
      let client: McpClient | undefined;
      try {
        client = await startClient([`--browserUrl=http://127.0.0.1:${port}`, TOOLS]);
        await openAndRead(client, url, version);
      } finally {
        await client?.stop();
        await context.close();
      }
    });
  }

  test('client starts the browser, installs the extension and reads Aurelia 2', async () => {
    test.setTimeout(60_000);
    const client = await startClient(['--isolated', '--categoryExtensions', `--filesystemRoot=${EXTENSION}`, TOOLS,
      `--executablePath=${chromium.executablePath()}`, ...(process.env.HEADED ? [] : ['--headless'])]);
    try {
      expect(await client.call('install_extension', { path: EXTENSION })).toContain('Extension installed');
      await openAndRead(client, 'http://localhost:4192/', 2);
    } finally {
      await client.stop();
    }
  });
});
