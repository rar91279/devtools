import { describe, it, expect, jest, spyOn, afterEach } from 'bun:test';
import { downloadJson } from '@/panel/download';

describe('downloadJson', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('clicks one anchor named after the file and revokes its blob URL once the timer runs', async () => {
    jest.useFakeTimers();
    const create = spyOn(URL, 'createObjectURL').mockReturnValue('blob:a');
    const revoke = spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clicks: { href: string; download: string }[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push({ href: this.href, download: this.download });
    });
    downloadJson('a.json', '{}');
    expect(clicks).toEqual([{ href: 'blob:a', download: 'a.json' }]);
    const blob = create.mock.calls[0][0] as Blob;
    expect([blob.type, await blob.text()]).toEqual(['application/json', '{}']);
    expect(revoke).not.toHaveBeenCalled();
    jest.runAllTimers();
    expect(revoke.mock.calls).toEqual([['blob:a']]);
  });
});
