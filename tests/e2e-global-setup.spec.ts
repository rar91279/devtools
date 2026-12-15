import { describe, expect, it } from 'bun:test';
import { fixtureProblem, previewFixture, v1Fixture } from '../e2e/global-setup';

describe('e2e fixture guard', () => {
  it('passes the preview marker with the expected outDir', () => {
    expect(fixtureProblem(previewFixture(4192, 'dist'), '{"fixture":"aurelia-app","outDir":"dist"}')).toBeUndefined();
  });

  it('fails on the index.html a dev server answers, naming the port', () => {
    const problem = fixtureProblem(previewFixture(4192, 'dist'), '<!DOCTYPE html>\n<html><head></head><body><my-app></my-app></body></html>');
    expect(problem).toContain('Port 4192 is served by something other than the e2e fixture');
    expect(problem).toContain('index.html');
    expect(problem).toContain('the suite never stops it');
  });

  it('fails on a marker for another build', () => {
    const problem = fixtureProblem(previewFixture(4174, 'dist-prod'), '{"fixture":"aurelia-app","outDir":"dist"}');
    expect(problem).toContain('Port 4174');
    expect(problem).toContain('"outDir":"dist"');
  });

  it('fails on a refused connection with the error', () => {
    const problem = fixtureProblem(previewFixture(4192, 'dist'), new Error('Unable to connect. Is the computer able to access the url?'));
    expect(problem).toContain('Port 4192');
    expect(problem).toContain('Unable to connect');
  });

  it('names the cause node fetch wraps in "fetch failed"', () => {
    const refused = new Error('fetch failed', { cause: Object.assign(new Error(''), { code: 'ECONNREFUSED' }) });
    expect(fixtureProblem(previewFixture(4192, 'dist'), refused)).toContain('fetch failed: ECONNREFUSED');
    expect(fixtureProblem(previewFixture(4190, 'dist'), new Error('fetch failed', { cause: new Error('bad port') }))).toContain('fetch failed: bad port');
  });

  it('accepts the Aurelia 1 page loading /dist/app.js and rejects other pages', () => {
    expect(fixtureProblem(v1Fixture(4175), '<html><body aurelia-app><script src="/dist/app.js"></script></body></html>')).toBeUndefined();
    expect(fixtureProblem(v1Fixture(4175), '<html><body></body></html>')).toContain('Port 4175');
  });
});
