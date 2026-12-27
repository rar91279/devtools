import { describe, expect, it } from 'bun:test';
import { formatMs, formatNumber, formatSize, formatWholeMs, percent, plural, times, withoutWarningPrefix } from '@/shared/notation';

describe('notation', () => {
  it('groups numbers from 1,000 on', () => {
    expect([0, 999, 1000, 2025, 1234567].map(formatNumber)).toEqual(['0', '999', '1,000', '2,025', '1,234,567']);
  });

  it('counts things and repeats', () => {
    expect([plural(0, 'match', 'matches'), plural(1, 'component'), plural(2025, 'component')]).toEqual(['0 matches', '1 component', '2,025 components']);
    expect([times(2), times(2025), times(3, '+')]).toEqual(['2 times', '2,025 times', '3+ times']);
  });

  it('writes durations with one decimal under 10 ms and whole above', () => {
    expect([300.4, 2.8, 9.94, 9.96, 10, 12.4, 1234.4].map(formatMs)).toEqual(['300 ms', '2.8 ms', '9.9 ms', '10 ms', '10 ms', '12 ms', '1,234 ms']);
  });

  it('reads tiny durations as less than 0.1 ms, an exact 0 included', () => {
    expect([0, 0.04, 0.05].map(formatMs)).toEqual(['<0.1 ms', '<0.1 ms', '0.1 ms']);
  });

  it('writes the whole milliseconds Chrome reports for frames and interactions', () => {
    expect([0, 8, 1204].map(formatWholeMs)).toEqual(['0 ms', '8 ms', '1,204 ms']);
  });

  it('writes a share in percent', () => {
    expect([percent(12, 100), percent(1, 3), percent(1, 1000), percent(0, 5), percent(1, 1)]).toEqual(['12 %', '33 %', '<1 %', '0 %', '100 %']);
  });

  it('counts an MB as 1,000,000 bytes', () => {
    expect([999, 1500, 999_999, 1_000_000, 41_200_000, 2_025_000_000].map(formatSize)).toEqual(['999 B', '1 KB', '999 KB', '1.0 MB', '41.2 MB', '2,025.0 MB']);
  });

  it('drops the prefix Aurelia puts before its warnings', () => {
    expect([withoutWarningPrefix('[DEV:aurelia] Fixture warning'), withoutWarningPrefix('AUR0815 [DEV:aurelia] x')]).toEqual(['Fixture warning', 'AUR0815 [DEV:aurelia] x']);
  });
});
