import { beforeEach, describe, expect, it, vi } from 'vitest';

import { gmGetText } from '@/utils/gm';

import butterJson from '../../../themes/butter-hatch.json';
import githubJson from '../../../themes/github.json';
import nordJson from '../../../themes/nord.json';
import paperJson from '../../../themes/zyunt-paper.json';
import { officialThemeUrl } from './catalog';
import { normalizeThemeUrl, parseTheme } from './schema';
import {
  ACTIVE_THEME_KEY,
  applyTheme,
  loadTheme,
  readThemeCache,
  rememberTheme,
  restoreTheme,
  THEME_CACHE_KEY,
} from './theme';

vi.mock('@/utils/gm', async (original) => ({ ...(await original<object>()), gmGetText: vi.fn() }));
const remoteUrl = 'https://raw.githubusercontent.com/example/themes/main/paper.json';
const selection = { preset: 'github' as const, url: remoteUrl };
const paperTheme = parseTheme(paperJson);

beforeEach(() => {
  vi.mocked(gmGetText).mockReset();
  localStorage.clear();
  applyTheme(null);
  document.documentElement.className = '';
});

describe('主题格式与来源', () => {
  it('规范化 GitHub 文件链接，并拒绝非受支持的来源', () => {
    expect(normalizeThemeUrl('https://github.com/example/themes/blob/main/paper.json')).toBe(
      remoteUrl,
    );
    expect(
      normalizeThemeUrl('https://cdn.jsdelivr.net/gh/example/themes@main/paper.json'),
    ).toContain('/gh/');
    for (const url of [
      'http://github.com/example/x/blob/main/a.json',
      'https://evil.com/a.json',
      'https://raw.githubusercontent.com.evil.com/x.json',
      'https://github.com/example/x/blob/main/a.js',
      'https://user:pass@raw.githubusercontent.com/x/a.json',
    ]) {
      expect(() => normalizeThemeUrl(url)).toThrow();
    }
  });
  it('拒绝缺失配色、未知版本和可注入的 CSS 内容', () => {
    for (const input of [
      { ...paperTheme, schemaVersion: 2 },
      { ...paperTheme, dark: {} },
      { ...paperTheme, light: { ...paperTheme.light, accent: 'red; }body{display:none}' } },
      { ...paperTheme, appearance: { ...paperTheme.appearance, radius: 100 } },
      { ...paperTheme, appearance: { ...paperTheme.appearance, texture: 'url(https://evil.com)' } },
      {
        ...paperTheme,
        appearance: { ...paperTheme.appearance, background: 'url(https://evil.com)' },
      },
      { ...paperTheme, appearance: { ...paperTheme.appearance, bodyFont: 'serif; color:red' } },
    ])
      expect(() => parseTheme(input)).toThrow();
  });
  it('旧纸间字体配置自动迁移，其他主题继续保留原有正文字体', () => {
    const legacy = {
      ...paperJson,
      appearance: { texture: 'paper', radius: 8, headingFont: 'serif' },
    };
    expect(parseTheme(legacy).appearance.bodyFont).toBe('serif');
    expect(parseTheme(githubJson).appearance.bodyFont).toBeUndefined();
    expect(parseTheme(nordJson).appearance.bodyFont).toBeUndefined();
  });
  it('旧纸间缓存与首屏快照升级悬停色，保留自定义配色', () => {
    const legacy = {
      ...paperTheme,
      light: { ...paperTheme.light, surfaceHover: '#fffdf8' },
    };
    const url = officialThemeUrl('zyunt-paper');
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({ [url]: legacy }));
    expect(readThemeCache()[url].light.surfaceHover).toBe(paperJson.light.surfaceHover);
    rememberTheme({ preset: 'zyunt-paper', url: '' }, legacy);
    restoreTheme();
    expect(document.getElementById('v2n-appearance-theme')?.textContent).toContain(
      `--v2n-card-hover:${paperJson.light.surfaceHover}`,
    );
    for (const custom of [
      { ...legacy, id: 'custom-paper' },
      { ...legacy, light: { ...legacy.light, surfaceHover: '#e8dbc4' } },
    ])
      expect(parseTheme(custom).light.surfaceHover).toBe(custom.light.surfaceHover);
  });
  it.each([
    { json: githubJson, expected: 'grid' },
    { json: nordJson, expected: 'aurora' },
    { json: paperJson, expected: 'paper' },
  ] as const)(
    '旧版 $json.name 缓存自动获得专属背景，显式纯色配置仍然有效',
    ({ json, expected }) => {
      const appearance = { ...json.appearance, background: undefined };
      expect(parseTheme({ ...json, appearance }).appearance.background).toBe(expected);
      expect(
        parseTheme({ ...json, appearance: { ...appearance, background: 'none' } }).appearance
          .background,
      ).toBe('none');
      expect(parseTheme({ ...json, id: 'custom', appearance }).appearance.background).toBe(
        appearance.texture,
      );
    },
  );
  it.each([paperJson, githubJson, nordJson, butterJson])(
    '$name 的深浅配色通过格式和文字对比度检查',
    (data) => {
      const theme = parseTheme(data);
      const luminance = (hex: string) => {
        const rgb = [1, 3, 5]
          .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
          .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
      };
      const contrast = (a: string, b: string) =>
        (Math.max(luminance(a), luminance(b)) + 0.05) /
        (Math.min(luminance(a), luminance(b)) + 0.05);
      for (const p of [theme.light, theme.dark]) {
        for (const color of [p.text, p.textSecondary, p.muted, p.accent])
          expect(contrast(color, p.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});

describe('按需加载与缓存', () => {
  it('Butter Hatch 首次可离线使用，手动更新后优先使用缓存', async () => {
    const selection = { preset: 'butter-hatch', url: '' } as const;
    expect(await loadTheme(selection)).toEqual(parseTheme(butterJson));
    expect(gmGetText).not.toHaveBeenCalled();
    const update = { ...butterJson, description: '更新' };
    vi.mocked(gmGetText).mockResolvedValue(JSON.stringify(update));
    await loadTheme(selection, true);
    expect(await loadTheme(selection)).toEqual(parseTheme(update));
    expect(gmGetText).toHaveBeenCalledTimes(1);
  });
  it('默认主题不访问网络，远程主题首次下载、再次使用缓存', async () => {
    await loadTheme({ preset: 'default', url: '' });
    expect(gmGetText).not.toHaveBeenCalled();
    vi.mocked(gmGetText).mockResolvedValue(JSON.stringify(paperTheme));
    expect(await loadTheme(selection)).toEqual(paperTheme);
    expect(gmGetText).toHaveBeenCalledWith(remoteUrl, { timeout: 10000, anonymous: true });
    vi.mocked(gmGetText).mockRejectedValue(new Error('offline'));
    expect(await loadTheme(selection)).toEqual(paperTheme);
    expect(gmGetText).toHaveBeenCalledTimes(1);
    await expect(loadTheme(selection, true)).rejects.toThrow('offline');
    expect(readThemeCache()[remoteUrl]).toEqual(paperTheme);
  });
  it.each([
    ['github-classic', githubJson],
    ['nord', nordJson],
    ['zyunt-paper', paperJson],
  ] as const)('官方主题 %s 直接从 GitHub 按需下载，不使用打包的配色', async (preset, data) => {
    vi.mocked(gmGetText).mockResolvedValue(JSON.stringify(data));
    expect(await loadTheme({ preset, url: '' })).toEqual(parseTheme(data));
    expect(gmGetText).toHaveBeenCalledWith(officialThemeUrl(preset), {
      timeout: 10000,
      anonymous: true,
    });
    await loadTheme({ preset, url: '' });
    expect(gmGetText).toHaveBeenCalledTimes(1);
  });
  it('旧版纸间快照可离线迁移，更新失败不丢失已有主题', async () => {
    const selection = { preset: 'zyunt-paper' as const, url: '' };
    rememberTheme(selection, paperTheme);
    vi.mocked(gmGetText).mockRejectedValue(new Error('offline'));
    expect(await loadTheme(selection)).toEqual(paperTheme);
    expect(gmGetText).not.toHaveBeenCalled();
    await expect(loadTheme(selection, true)).rejects.toThrow('offline');
    expect(readThemeCache()[officialThemeUrl('zyunt-paper')]).toEqual(paperTheme);
  });
  it('拒绝官方配置错配，失败响应不会进入缓存', async () => {
    vi.mocked(gmGetText).mockResolvedValue(JSON.stringify(paperTheme));
    await expect(loadTheme({ preset: 'github-classic', url: '' })).rejects.toThrow('不匹配');
    expect(readThemeCache()).toEqual({});
  });
  it('无效响应和超大文件不会污染已有缓存', async () => {
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({ [remoteUrl]: paperTheme }));
    for (const response of [
      '<html>404</html>',
      JSON.stringify({ schemaVersion: 5 }),
      ' '.repeat(65537),
    ]) {
      vi.mocked(gmGetText).mockResolvedValue(response);
      await expect(loadTheme(selection, true)).rejects.toThrow();
      expect(readThemeCache()[remoteUrl]).toEqual(paperTheme);
    }
  });
  it('缓存最多保留八个主题，并跳过损坏条目', async () => {
    vi.mocked(gmGetText).mockResolvedValue(JSON.stringify(paperTheme));
    for (let n = 0; n < 10; n++)
      await loadTheme({ preset: 'github', url: remoteUrl.replace('paper.json', `${n}.json`) });
    expect(Object.keys(readThemeCache())).toHaveLength(8);
    localStorage.setItem(THEME_CACHE_KEY, '{broken');
    expect(readThemeCache()).toEqual({});
  });
  it('恢复已选主题并在切回默认后完全移除覆盖', () => {
    rememberTheme(selection, paperTheme);
    restoreTheme();
    expect(document.documentElement.dataset.v2nTheme).toBe('zyunt-paper');
    expect(document.documentElement.dataset.v2nThemeBackground).toBe('paper');
    expect(document.getElementById('v2n-appearance-theme')?.textContent).toContain(
      paperTheme.light.background,
    );
    applyTheme(null);
    rememberTheme({ preset: 'default', url: '' }, null);
    expect(document.documentElement.hasAttribute('data-v2n-theme')).toBe(false);
    expect(document.documentElement.hasAttribute('data-v2n-theme-texture')).toBe(false);
    expect(document.documentElement.hasAttribute('data-v2n-theme-background')).toBe(false);
    expect(document.getElementById('v2n-appearance-theme')).toBeNull();
    expect(localStorage.getItem(ACTIVE_THEME_KEY)).toBeNull();
  });
});
