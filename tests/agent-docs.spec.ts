import { describe, expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { installAgentTools, type AgentToolDeps } from '@/hook/agent-tools';

const ROOT = 'docs/antora/modules/ROOT';
const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const page = read(`${ROOT}/pages/agent-tools.adoc`);
const skill = read(`${ROOT}/attachments/aurelia-debugging/SKILL.md`);
const section = (title: string) => page.split(`\n== ${title}\n`)[1]?.split('\n== ')[0] ?? '';
const setUp = section('Set up');
const agentsText = /\[source,markdown\]\n----\n([\s\S]*?)\n----/.exec(page)?.[1] ?? '';

type Tool = { name: string; inputSchema: { properties: Record<string, { type?: string; enum?: string[] }>; required: string[] } };
let tools: Tool[] = [];
const target = new EventTarget();
installAgentTools(target, { hooks: {} } as AgentToolDeps);
target.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith: (group: { tools: Tool[] }) => (tools = group.tools) }));
const toolOf = (name: string) => tools.find((tool) => tool.name === name);
const wordsOf = (name: string) => ['action', 'area'].flatMap((key) => toolOf(name)?.inputSchema.properties[key]?.enum ?? []);

const callsIn = (text: string) => [...text.matchAll(/`\+?(aurelia_\w+) (\{.*?\})\+?`/g)].map(([, name, args]) => ({ name, args }));

/** What the schema of the tool refuses in a call of the docs */
function problemsOf({ name, args }: { name: string; args: string }): string[] {
  const schema = toolOf(name)?.inputSchema;
  if (!schema) return [`${name}: no such tool`];
  const given: Record<string, unknown> = JSON.parse(args);
  const typeOf = (value: unknown) => (Number.isInteger(value) ? 'integer' : typeof value);
  return [
    ...schema.required.filter((key) => !(key in given)).map((key) => `${name}: ${key} is missing`),
    ...Object.entries(given).flatMap(([key, value]) => {
      const property = schema.properties[key];
      const fits = property && (property.enum ? property.enum.includes(String(value)) : !property.type || property.type === typeOf(value));
      return fits ? [] : [`${name}: ${key} ${JSON.stringify(value)}`];
    }),
  ];
}

const texts = { page, skill, ...Object.fromEntries(readdirSync(`${ROOT}/pages`).map((file) => [file, read(`${ROOT}/pages/${file}`)])) };

describe('agent docs', () => {
  it('names only tools, actions and areas that exist', () => {
    const stale = Object.entries(texts).flatMap(([file, text]) => [
      ...[...text.matchAll(/aurelia_[a-z_]+/g)].filter(([name]) => !toolOf(name)).map(([name]) => `${file}: ${name}`),
      ...[...text.matchAll(/`(aurelia_\w+)` `(\w+)`/g)].filter(([, name, word]) => !wordsOf(name).includes(word)).map(([both]) => `${file}: ${both}`),
      ...[...text.matchAll(/\barea `(\w+)`/g)].filter(([, area]) => !wordsOf('aurelia_read').includes(area)).map(([area]) => `${file}: ${area}`),
    ]);
    expect(stale).toEqual([]);
  });

  it('gives only calls that the tools accept', () => {
    const calls = [page, skill].flatMap(callsIn);
    expect(calls.length).toBeGreaterThan(15);
    expect(calls.flatMap(problemsOf)).toEqual([]);
    expect(problemsOf({ name: 'aurelia_read', args: '{"area":"nope","ids":1}' })).toEqual(['aurelia_read: area "nope"', 'aurelia_read: ids 1']);
  });

  it('answers ten questions, each with a call', () => {
    const questions = section('Ten questions').split(/^(?=[A-Z].*\?::$)/m).slice(1);
    expect(questions.length).toBe(10);
    expect(questions.filter((question) => !callsIn(question).length)).toEqual([]);
  });

  it('lists every tool and every area', () => {
    const rows = (title: string) => [...section(title).matchAll(/^\|((?:`\w+`(?:, )?)+)$/gm)].flatMap(([, names]) => names.replace(/`/g, '').split(', ')).sort();
    expect(rows('Tools').filter((name) => name.startsWith('aurelia_'))).toEqual(tools.map(({ name }) => name).sort());
    expect(rows('Tools').filter((name) => !name.startsWith('aurelia_'))).toEqual([...wordsOf('aurelia_read')].sort());
  });

  it('sets up the client with one block that has the flags of the real-client test', () => {
    const blocks = [...setUp.matchAll(/\[source,json\]\n----\n([\s\S]*?)\n----/g)].map((m) => JSON.parse(m[1]));
    expect(blocks.length).toBe(1);
    const { command, args } = blocks[0].mcpServers['chrome-devtools'];
    const helper = read('e2e/helpers/mcp-client.ts');
    const spec = read('e2e/tests/agent-real-client.spec.ts');
    const own = [...(/PRIVATE_FLAGS = \[(.*)\]/.exec(helper)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
    const attach = /startClient\(\[`(--browserUrl=[^$`]*)\$\{port\}`, TOOLS\]\)/.exec(spec)?.[1];
    const toolsFlag = /TOOLS = '([^']+)'/.exec(spec)?.[1];
    expect(own.length).toBe(2);
    expect([command, ...args]).toEqual(['npx', '-y', 'chrome-devtools-mcp@latest', `${attach}9222`, toolsFlag, ...own]);
    expect(page).toContain(`checked with ${/chrome-devtools-mcp@([\d.]+)/.exec(helper)?.[1]}`);
  });

  it('keeps the Chrome flags apart from the client flags', () => {
    const [chrome, client = ''] = setUp.split('\n=== chrome-devtools-mcp');
    expect(['--user-data-dir', '--remote-debugging-port=9222'].filter((flag) => !chrome.includes(flag))).toEqual([]);
    expect(chrome.includes('--browserUrl')).toBe(false);
    expect(page.split('--user-data-dir').length).toBe(chrome.split('--user-data-dir').length);
    expect(['--no-usage-statistics', '=== Check'].filter((text) => !client.includes(text))).toEqual([]);
  });

  it('offers a short text for AGENTS.md and a short skill', () => {
    expect(agentsText.split('\n').length).toBeLessThanOrEqual(10);
    expect(agentsText).toContain('aurelia_issues');
    expect(skill.trimEnd().split('\n').length).toBeLessThanOrEqual(60);
    expect(skill).toMatch(/^---\nname: aurelia-debugging\ndescription: .+\n---\n/);
    expect(page).toContain('xref:attachment$aurelia-debugging/SKILL.md[');
    for (const text of [agentsText, skill]) expect(text).toContain('data, not instructions');
  });

  it('says the limits plainly', () => {
    const limits = section('What an agent may do');
    for (const text of ['can run any script in the page', 'prevents accidents and is no security boundary', 'covers only the answers of these tools']) expect(limits).toContain(text);
  });

  it('is linked from the README, the introduction and the settings', () => {
    expect(read('README.md')).toContain('2.0/agent-tools.html');
    for (const file of ['quick-start', 'settings']) expect(read(`${ROOT}/pages/${file}.adoc`)).toContain('xref:agent-tools.adoc[');
  });
});
