import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { lockPageScroll } from './scroll-lock';

describe('弹层背景滚动锁定', () => {
  const releases: (() => void)[] = [];
  const lock = () => {
    const release = lockPageScroll();
    releases.push(release);
    return release;
  };
  beforeEach(() => {
    document.body.removeAttribute('style');
    document.documentElement.removeAttribute('style');
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      window.innerWidth - 15,
    );
  });
  afterEach(() => {
    releases.splice(0).forEach((release) => release());
    vi.restoreAllMocks();
  });

  it('关闭图片预览后外层帖子仍锁定，最后关闭帖子才恢复页面', () => {
    const closePost = lock();
    const closeImage = lock();
    closeImage();
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.paddingRight).toBe('15px');
    closePost();
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.paddingRight).toBe('');
  });

  it('非逆序关闭与重复清理不会提前释放另一个弹层的锁', () => {
    const closePost = lock();
    const closeSettings = lock();
    closePost();
    closePost();
    expect(document.body.style.overflow).toBe('hidden');
    closeSettings();
    expect(document.body.style.overflow).toBe('');
  });

  it('恢复宿主页面原有的 overflow、内边距及 important 优先级', () => {
    document.documentElement.style.setProperty('overflow', 'scroll', 'important');
    document.body.style.setProperty('overflow', 'auto');
    document.body.style.setProperty('padding-right', '12px', 'important');
    const close = lock();
    expect(document.body.style.paddingRight).toBe('27px');
    close();
    expect(document.documentElement.style.overflow).toBe('scroll');
    expect(document.documentElement.style.getPropertyPriority('overflow')).toBe('important');
    expect(document.body.style.overflow).toBe('auto');
    expect(document.body.style.paddingRight).toBe('12px');
    expect(document.body.style.getPropertyPriority('padding-right')).toBe('important');
  });

  it('页面已预留稳定滚动条空间时不重复补偿', () => {
    document.documentElement.style.scrollbarGutter = 'stable';
    const close = lock();
    expect(document.body.style.paddingRight).toBe('');
    close();
  });
});
