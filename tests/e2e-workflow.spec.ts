import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { e2eReporter } from '../e2e/reporter';

type Step = { name?: string; uses?: string; if?: string; run?: string; env?: Record<string, string | boolean>; with?: Record<string, string | boolean | number> };
type Job = {
  needs?: string | string[];
  if?: string;
  'timeout-minutes'?: number;
  strategy?: { 'fail-fast'?: boolean; matrix?: { shard?: number[] } };
  steps: Step[];
};

const root = join(__dirname, '..');
const workflow = Bun.YAML.parse(readFileSync(join(root, '.github', 'workflows', 'e2e-tests.yml'), 'utf8')) as {
  on: Record<string, { 'paths-ignore'?: string[] }>;
  concurrency?: { group: string; 'cancel-in-progress': boolean };
  jobs: { e2e: Job; 'merge-reports': Job };
};
const e2e = workflow.jobs.e2e;
const merge = workflow.jobs['merge-reports'];
const uploads = (job: Job) => job.steps.filter((step) => step.uses?.startsWith('actions/upload-artifact'));
const runStep = e2e.steps.find((step) => step.run?.includes('playwright test'));

describe('E2E workflow', () => {
  it('skips pushes and pull requests that change only docs, openspec or Markdown', () => {
    for (const trigger of ['push', 'pull_request']) expect(workflow.on[trigger]['paths-ignore']).toEqual(['docs/**', 'openspec/**', '**/*.md']);
  });

  it('cancels an older run of the same ref and stops each shard after 60 minutes', () => {
    expect(workflow.concurrency).toEqual({ group: 'e2e-${{ github.ref }}', 'cancel-in-progress': true });
    expect(e2e['timeout-minutes']).toBe(60);
  });

  it('runs the suite in four shards that do not cancel each other', () => {
    expect(e2e.strategy).toEqual({ 'fail-fast': false, matrix: { shard: [1, 2, 3, 4] } });
    expect(runStep?.run).toContain('--shard=${{ matrix.shard }}/${{ strategy.job-total }}');
    expect(runStep?.env).toEqual({ CI: true, SHARD: '${{ matrix.shard }}' });
  });

  it('uploads each shard blob report and traces under a shard name unless the run was cancelled', () => {
    expect(uploads(e2e).map((step) => [step.with?.name, step.with?.path, step.if])).toEqual([
      ['blob-report-${{ matrix.shard }}', 'blob-report/', '${{ !cancelled() }}'],
      ['test-traces-${{ matrix.shard }}', 'test-results/', '${{ !cancelled() }}'],
    ]);
  });

  it('merges the shard reports into one html report and the json results', () => {
    expect(merge.needs).toEqual(['e2e']);
    expect(merge.if).toBe('${{ !cancelled() }}');
    const download = merge.steps.find((step) => step.uses?.startsWith('actions/download-artifact'));
    expect(download?.with).toEqual({ path: 'all-blob-reports', pattern: 'blob-report-*', 'merge-multiple': true });
    const mergeStep = merge.steps.find((step) => step.run?.includes('merge-reports'));
    expect(mergeStep?.run).toBe('bun x playwright merge-reports --reporter=html,json all-blob-reports');
    expect(mergeStep?.env).toEqual({ PLAYWRIGHT_JSON_OUTPUT_NAME: 'test-results/results.json' });
    expect(uploads(merge).map((step) => [step.with?.name, step.with?.path, step.if])).toEqual([
      ['playwright-report', 'playwright-report/', '${{ !cancelled() }}'],
      ['results', 'test-results/results.json', '${{ !cancelled() }}'],
    ]);
  });
});

describe('e2e reporter', () => {
  it('writes the github annotations, the html report and a json file on CI', () => {
    expect(e2eReporter(true)).toEqual([['github'], ['html', { open: 'never' }], ['json', { outputFile: '../test-results/results.json' }]]);
  });

  it('writes the github annotations and a blob report for one CI shard', () => {
    expect(e2eReporter(true, '2')).toEqual([['github'], ['blob']]);
  });

  it('keeps the html report locally, with or without a shard', () => {
    expect(e2eReporter(false)).toBe('html');
    expect(e2eReporter(false, '2')).toBe('html');
  });
});
