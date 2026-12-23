import type { ReporterDescription } from '@playwright/test';

/** On CI: annotations in the run, plus an html report and a json file the workflow uploads even when the run is green with flaky tests. Playwright resolves outputFile against this config folder, so the json path climbs to the root test-results/. A CI shard writes a blob report instead, which the workflow's merge job turns into the html report and the json file. */
export function e2eReporter(ci: boolean, shard?: string): 'html' | ReporterDescription[] {
  if (!ci) return 'html';
  if (shard) return [['github'], ['blob']];
  return [['github'], ['html', { open: 'never' }], ['json', { outputFile: '../test-results/results.json' }]];
}
