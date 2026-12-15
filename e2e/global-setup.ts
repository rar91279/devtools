export interface FixtureCheck {
  port: number;
  path: string;
  accepts: (body: string) => boolean;
}

export const previewFixture = (port: number, outDir: string): FixtureCheck => ({
  port,
  path: '/__e2e-fixture',
  accepts: (body) => body === JSON.stringify({ fixture: 'aurelia-app', outDir }),
});

export const v1Fixture = (port: number): FixtureCheck => ({
  port,
  path: '/',
  accepts: (body) => body.includes('/dist/app.js'),
});

const causeOf = (error: Error) => {
  const cause = error.cause as { code?: string; message?: string } | undefined;
  return cause?.code || cause?.message;
};

export function fixtureProblem(check: FixtureCheck, answer: string | Error): string | undefined {
  if (typeof answer === 'string' && check.accepts(answer)) return undefined;
  const seen = answer instanceof Error
    ? `connection failed: ${[answer.message, causeOf(answer)].filter(Boolean).join(': ')}`
    : /<html/i.test(answer) ? 'it answered an index.html page' : `it answered ${answer.slice(0, 200)}`;
  return `Port ${check.port} is served by something other than the e2e fixture (${seen}). `
    + 'A preview started by hand may also hold an old build. Stop that server or free the port; the suite never stops it.';
}

async function read(check: FixtureCheck): Promise<string | Error> {
  try {
    const response = await fetch(`http://localhost:${check.port}${check.path}`, { signal: AbortSignal.timeout(5000) });
    return await response.text();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

// Playwright starts or reuses the webServers before globalSetup, so this sees whatever answers on each port
export async function guardFixtures(checks: FixtureCheck[]): Promise<void> {
  const problems = (await Promise.all(checks.map(async (check) => fixtureProblem(check, await read(check))))).filter(Boolean);
  if (problems.length) throw new Error(problems.join('\n'));
}

export default () => guardFixtures([previewFixture(4192, 'dist'), previewFixture(4174, 'dist-prod'), v1Fixture(4175)]);
