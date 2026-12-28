import { chromium, expect, test } from '@playwright/test';
import path from 'path';
import { launchWithDevTools } from '../helpers/devtools-cdp';
import { clientProblem, startClient, type McpClient } from '../helpers/mcp-client';

// The published chrome-devtools-mcp opens DevTools itself, which loads the extension's devtools page and with it our tools

const EXTENSION = path.join(__dirname, '..', '..', 'dist');
const TOOLS = '--categoryExperimentalThirdParty=true';
const pageId = 1;
const json = (text: string) => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
const runTool = async (client: McpClient, toolName: string, params: object) => json(await client.call('execute_3p_developer_tool', { pageId, toolName, params: JSON.stringify(params) }));

async function openAndRead(client: McpClient, url: string, version: number) {
  await client.call('navigate_page', { pageId, type: 'url', url });
  expect(await client.call('list_3p_developer_tools', { pageId })).not.toContain('aurelia_issues');
  expect(await client.call('open_devtools', { pageId })).toContain('DevTools window opened successfully');
  await expect.poll(() => client.call('list_3p_developer_tools', { pageId }), { timeout: 10_000 }).toContain('name="aurelia_component_tree"');
  expect(await client.call('list_3p_developer_tools', { pageId })).toContain('Aurelia DevTools:');

  const tree = () => client.call('execute_3p_developer_tool', { pageId, toolName: 'aurelia_component_tree', params: '{"depth":0}' });
  const root = { version, components: [{ id: expect.stringMatching(/^aui-\d+$/), name: 'app', kind: 'custom-element' }] };
  expect(json(await tree())).toMatchObject(root);

  await client.call('navigate_page', { pageId, type: 'reload' });
  await expect.poll(async () => json(await tree().catch(() => '{}')), { timeout: 10_000 }).toMatchObject(root);

  // the page goes 100 ms after this answer
  const profiler = async (params: object) => json(await client.call('execute_3p_developer_tool', { pageId, toolName: 'aurelia_profiler', params: JSON.stringify(params) }).catch(() => '{}'));
  expect((await profiler({ action: 'start', reload: true })).error).toContain('“Let AI agents change the app”');
  await client.call('evaluate_script', { pageId, function: '() => window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.allowAgentActions(true)' });
  expect((await profiler({ action: 'start', reload: true })).note).toContain('The page reloads now');
  await expect.poll(async () => (await profiler({ action: 'status' })).activities ?? 0, { timeout: 10_000 }).toBeGreaterThan(0);
  expect((await profiler({ action: 'stop', component: 'app' })).startup.steps.length).toBeGreaterThan(0);
}

/** Runs Check for leaks over two trips to About; whether about-page is still in memory */
async function aboutLeaks(client: McpClient, onAbout = async () => {}): Promise<boolean> {
  const go = async (nav: string, page: string) => {
    await client.call('evaluate_script', { pageId, function: `() => document.querySelector('${nav}').click()` });
    await expect.poll(() => client.call('evaluate_script', { pageId, function: `() => 'shown: ' + !!document.querySelector('${page}')` }), { timeout: 10_000 }).toContain('shown: true');
  };
  const trip = async (inAbout?: () => Promise<void>) => {
    await go('.nav-about', '.about-page');
    await inAbout?.();
    await go('.nav-home', '.home-page');
  };
  expect((await runTool(client, 'aurelia_memory', { action: 'start' })).note).toContain('do not call aurelia_component_state');
  await trip();
  expect((await runTool(client, 'aurelia_memory', { action: 'next' })).note).toContain('Then call finish.');
  await trip(onAbout);
  return (await runTool(client, 'aurelia_memory', { action: 'finish' })).leaked.some(({ name }: { name: string }) => name === 'about-page');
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

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`a leak check through the client names no component the client keeps, unless the answer held its host, on Aurelia ${version}`, async () => {
      test.setTimeout(90_000);
      const { context, port } = await launchWithDevTools({ autoOpen: false });
      let client: McpClient | undefined;
      try {
        client = await startClient([`--browserUrl=http://127.0.0.1:${port}`, TOOLS]);
        await client.call('navigate_page', { pageId, type: 'url', url });
        await client.call('open_devtools', { pageId });
        await expect.poll(() => client!.call('list_3p_developer_tools', { pageId }), { timeout: 10_000 }).toContain('name="aurelia_memory"');
        // Chrome can keep a removed component without a holder past one collection, so a leak is checked twice
        expect((await aboutLeaks(client)) && (await aboutLeaks(client))).toBe(false);
        // the client keeps the host of this answer, and with it the component; a routed component of Aurelia 1 has no host to keep
        expect(await aboutLeaks(client, async () => {
          const { matches } = await runTool(client!, 'aurelia_component_tree', { name: 'about-page' });
          await runTool(client!, 'aurelia_component_state', { id: matches[0].id });
        })).toBe(version === 2);
      } finally {
        await client?.stop();
        await context.close();
      }
    });
  }

  test('client starts the browser, installs the extension and reads Aurelia 2', async () => {
    test.setTimeout(60_000);
    const client = await startClient(['--isolated', '--categoryExtensions', `--filesystemRoot=${EXTENSION}`, TOOLS,
      `--executablePath=${chromium.executablePath()}`, ...(process.env.HEADED ? [] : ['--headless']),
      // Playwright starts its own browser without the sandbox too; Ubuntu 24 and containers allow none
      ...(process.platform === 'linux' ? ['--chromeArg=--no-sandbox'] : [])]);
    try {
      expect(await client.call('install_extension', { path: EXTENSION })).toContain('Extension installed');
      await openAndRead(client, 'http://localhost:4192/', 2);
    } finally {
      await client.stop();
    }
  });
});
