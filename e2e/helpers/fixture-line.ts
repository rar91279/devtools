import { readFileSync } from 'fs';
import path from 'path';

/** The line of a fixture's source file, below e2e/fixtures, that holds `code` */
export function lineIn(file: string, code: string): number {
  const at = readFileSync(path.join(__dirname, '../fixtures', file), 'utf8').split('\n').findIndex((line) => line.includes(code));
  if (at < 0) throw new Error(`${file} has no ${code}`);
  return at + 1;
}
