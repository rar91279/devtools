import type { ReporterDescription } from '@playwright/test';

/** On CI: annotations in the run, plus an html report and a json file the workflow uploads even when the run is green with flaky tests. Playwright resolves outputFile against this config folder, so the json path climbs to the root test-results/. */
export function e2eReporter(ci: boolean): 'html' | ReporterDescription[] {
  return ci ? [['github'], ['html', { open: 'never' }], ['json', { outputFile: '../test-results/results.json' }]] : 'html';
}
