import { beforeEach, describe, expect, it, vi } from 'vitest';

import { gmPublicImage } from './gm';

const requestImage = vi.hoisted(() => vi.fn());
vi.mock('$', () => ({ GM_xmlhttpRequest: requestImage }));

describe('长图导出跨域读图', () => {
  beforeEach(() => requestImage.mockClear());

  it('可匿名读取帖子 1264752 中的 WebP 原图', async () => {
    const url = new URL('https://cdn.tw93.fun/blog/pic/hangzhou-food-16.webp');
    const image = new Blob(['test'], { type: 'image/webp' });
    const result = gmPublicImage(url, new AbortController().signal);
    const [request] = requestImage.mock.calls[0];
    expect(request).toMatchObject({
      method: 'GET',
      anonymous: true,
      responseType: 'blob',
      url: url.href,
    });
    request.onload({ status: 200, response: image });
    await expect(result).resolves.toBe(image);
  });

  it.each([
    'https://cdn.tw93.fun.example.org/a.png',
    'https://user@cdn.tw93.fun/a.png',
    'http://cdn.tw93.fun/a.png',
  ])('拒绝非授权地址 %s', async (src) => {
    await expect(gmPublicImage(new URL(src), new AbortController().signal)).rejects.toThrow();
    expect(requestImage).not.toHaveBeenCalled();
  });
});
