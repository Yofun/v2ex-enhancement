import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { session } from '@/core/session';

import { NIGHT_KEY, readSiteNight, subscribeSiteTheme, syncSiteTheme } from './site-theme';

let systemDark = false;
let media: MediaQueryList;
let stop: (() => void) | undefined;

beforeEach(() => {
  document.documentElement.className = '';
  document.documentElement.removeAttribute('data-site-theme');
  document.body.className = '';
  document.body.innerHTML = '<div id="Wrapper"></div>';
  localStorage.clear();
  session.isNight = false;
  systemDark = false;
  media = new EventTarget() as MediaQueryList;
  Object.defineProperty(media, 'matches', { get: () => systemDark });
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => media),
  );
});

afterEach(() => {
  stop?.();
  stop = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('原站主题同步', () => {
  it('显式浅深模式优先于旧标记，自动模式读取系统偏好', () => {
    document.getElementById('Wrapper')!.className = 'Night';
    document.documentElement.dataset.siteTheme = 'light';
    expect(readSiteNight(true)).toBe(false);
    document.documentElement.dataset.siteTheme = 'dark';
    expect(readSiteNight(false)).toBe(true);
    document.documentElement.dataset.siteTheme = 'auto';
    expect(readSiteNight(false)).toBe(false);
    expect(readSiteNight(true)).toBe(true);
  });

  it.each(['html', 'body', '#Wrapper'])('兼容旧页面 %s 的 Night 标记', (selector) => {
    document.querySelector(selector)!.classList.add('Night');
    expect(readSiteNight()).toBe(true);
    document.querySelector(selector)!.classList.remove('Night');
    expect(readSiteNight()).toBe(false);
  });

  it('手动切换同步 class、React 订阅和缓存，重复标记只通知一次', async () => {
    const changed = vi.fn();
    stop = subscribeSiteTheme(changed);
    document.documentElement.dataset.siteTheme = 'dark';
    document.getElementById('Wrapper')!.classList.add('Night');
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(session.isNight).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(NIGHT_KEY)).toBe('1');
    document.documentElement.classList.add('v2n-compact');
    document.documentElement.dataset.siteTheme = 'light';
    document.getElementById('Wrapper')!.classList.remove('Night');
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(2));
    expect(session.isNight).toBe(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(NIGHT_KEY)).toBe('0');
  });

  it('旧页面动态切换 Night 也能同步', async () => {
    const changed = vi.fn();
    stop = subscribeSiteTheme(changed);
    document.getElementById('Wrapper')!.classList.add('Night');
    await vi.waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(session.isNight).toBe(true);
  });

  it('系统变化只影响自动模式，取消订阅后停止监听', async () => {
    const changed = vi.fn();
    document.documentElement.dataset.siteTheme = 'auto';
    stop = subscribeSiteTheme(changed);
    systemDark = true;
    media.dispatchEvent(new Event('change'));
    expect(session.isNight).toBe(true);
    document.documentElement.dataset.siteTheme = 'light';
    await vi.waitFor(() => expect(session.isNight).toBe(false));
    media.dispatchEvent(new Event('change'));
    expect(session.isNight).toBe(false);
    stop();
    document.documentElement.dataset.siteTheme = 'dark';
    media.dispatchEvent(new Event('change'));
    await Promise.resolve();
    expect(session.isNight).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('缓存不可写时仍可切换主题', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    document.documentElement.dataset.siteTheme = 'dark';
    expect(() => syncSiteTheme()).not.toThrow();
    expect(session.isNight).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
