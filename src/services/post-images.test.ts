import { afterEach, describe, expect, it, vi } from 'vitest';

import { offerLinkedImage, onImageError } from './post-images';

describe('帖子图片手动加载', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  function pendingImages() {
    const requests: HTMLImageElement[] = [];
    vi.stubGlobal('Image', function () {
      const img = document.createElement('img');
      requests.push(img);
      return img;
    });
    return requests;
  }

  it('带链接的附言图片失败后支持多次重试，恢复后仍保留原链接和替代文字', () => {
    const requests = pendingImages();
    document.body.innerHTML =
      '<div class="subtle"><div class="topic_content"><a href="/source"><img src="https://example.com/a.jpg" alt="配图"></a></div></div>';
    const original = document.querySelector('img')!;
    original.addEventListener('error', onImageError);
    original.dispatchEvent(new Event('error'));
    original.dispatchEvent(new Event('error'));
    expect(document.querySelectorAll('button')).toHaveLength(1);
    expect(document.querySelector('a button')).toBeNull();
    expect(document.querySelector('.v2n-image-fallback a')?.getAttribute('href')).toBe(
      original.src,
    );
    const button = document.querySelector('button')!;
    button.click();
    button.click();
    expect(requests).toHaveLength(1);
    expect(requests[0].referrerPolicy).toBe('no-referrer');
    requests[0].dispatchEvent(new Event('error'));
    expect(button.disabled).toBe(false);
    button.click();
    requests[1].dispatchEvent(new Event('load'));
    expect(document.querySelector('a[href="/source"] img')).toBe(requests[1]);
    expect(requests[1].alt).toBe('配图');
    expect(document.querySelector('.v2n-image-fallback')).toBeNull();
  });

  it('未展开的直链仅点击时加载，超时可重试，旧请求不会覆盖新结果', () => {
    vi.useFakeTimers();
    const requests = pendingImages();
    document.body.innerHTML = '<a href="https://example.com/a.webp?size=2">链接</a>';
    const link = document.querySelector('a')!;
    offerLinkedImage(link);
    expect(requests).toHaveLength(0);
    const button = document.querySelector('button')!;
    button.click();
    expect(requests[0].src).toBe(link.href);
    vi.advanceTimersByTime(15000);
    expect(button.disabled).toBe(false);
    button.click();
    requests[0].dispatchEvent(new Event('load'));
    expect(link.querySelector('img')).toBeNull();
    requests[1].dispatchEvent(new Event('load'));
    expect(link.querySelector('img')).toBe(requests[1]);
    expect(button.isConnected).toBe(false);
  });

  it('不在头像、卡片、正文外或非 HTTP 链接上插入控件', () => {
    document.body.innerHTML =
      '<img src="/a.jpg"><div class="reply_content"><img class="avatar" src="/b.jpg"><a class="v2n-topic-card"><img src="/c.png"></a></div><a href="javascript:bad.jpg">链接</a>';
    for (const img of document.images) {
      img.addEventListener('error', onImageError);
      img.dispatchEvent(new Event('error'));
    }
    offerLinkedImage(document.querySelector('a[href]')!);
    expect(document.querySelector('button')).toBeNull();
  });
});
