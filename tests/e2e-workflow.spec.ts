import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { e2eReporter } from '../e2e/reporter';

const root = join(__dirname, '..');
const workflow = Bun.YAML.parse(readFileSync(join(root, '.github', 'workflows', 'e2e-tests.yml'), 'utf8')) as {
  on: Record<string, { 'paths-ignore'?: string[] }>;
  concurrency?: { group: string; 'cancel-in-progress': boolean };
  jobs: { e2e: { 'timeout-minutes'?: number; steps: Array<{ name?: string; uses?: string; if?: string; with?: { path?: string } }> } };
};

describe('E2E workflow', () => {
  it('skips pushes and pull requests that change only docs, openspec or Markdown', () => {
    for (const trigger of ['push', 'pull_request']) expect(workflow.on[trigger]['paths-ignore']).toEqual(['docs/**', 'openspec/**', '**/*.md']);
  });

  it('cancels an older run of the same ref and stops after 60 minutes', () => {
    expect(workflow.concurrency).toEqual({ group: 'e2e-${{ github.ref }}', 'cancel-in-progress': true });
    expect(workflow.jobs.e2e['timeout-minutes']).toBe(60);
  });

  it('uploads the html report and the results unless the run was cancelled', () => {
    const uploads = workflow.jobs.e2e.steps.filter((step) => step.uses?.startsWith('actions/upload-artifact'));
    expect(uploads.map((step) => [step.with?.path, step.if])).toEqual([
      ['playwright-report/', '${{ !cancelled() }}'],
      ['test-results/', '${{ !cancelled() }}'],
    ]);
  });
});

describe('e2e reporter', () => {
  it('writes the github annotations, the html report and a json file on CI', () => {
    expect(e2eReporter(true)).toEqual([['github'], ['html', { open: 'never' }], ['json', { outputFile: '../test-results/results.json' }]]);
  });

  it('keeps the html report locally', () => {
    expect(e2eReporter(false)).toBe('html');
  });
});
