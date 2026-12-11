import type { ThemePreset } from '@/core/types';

export type { ThemePreset } from '@/core/types';

export const paletteKeys = [
  'background',
  'surface',
  'surfaceAlt',
  'surfaceHover',
  'header',
  'text',
  'textSecondary',
  'muted',
  'border',
  'accent',
  'onAccent',
  'accentSoft',
  'danger',
  'success',
  'warning',
  'wave',
] as const;

export type ThemePalette = Record<(typeof paletteKeys)[number], string>;
export const themeBackgrounds = ['paper', 'grid', 'aurora', 'waves', 'none'] as const;
export type ThemeBackground = (typeof themeBackgrounds)[number];
export interface ThemeSelection {
  preset: ThemePreset;
  url: string;
}
export interface ThemeDefinition {
  schemaVersion: 1;
  id: string;
  name: string;
  description: string;
  reference?: string;
  appearance: {
    texture: 'paper' | 'waves' | 'none';
    background?: ThemeBackground;
    radius: number;
    headingFont: 'sans' | 'serif';
    bodyFont?: 'sans' | 'serif';
  };
  light: ThemePalette;
  dark: ThemePalette;
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function palette(value: unknown): ThemePalette {
  if (
    !record(value) ||
    Object.keys(value).some((key) => !paletteKeys.includes(key as (typeof paletteKeys)[number]))
  ) {
    throw new Error('主题配色字段不正确，请参考主题配置示例。');
  }
  const result = {} as ThemePalette;
  for (const key of paletteKeys) {
    const color = value[key];
    if (typeof color !== 'string' || !/^#[a-f\d]{6}$/i.test(color)) {
      throw new Error(`主题颜色 ${key} 必须是 #RRGGBB 格式。`);
    }
    result[key] = color;
  }
  return result;
}

/** 只接受声明式颜色与有限的外观选项，不执行远程脚本或任意 CSS。 */
export function parseTheme(value: unknown): ThemeDefinition {
  if (!record(value) || value.schemaVersion !== 1)
    throw new Error('不支持此主题格式，请使用 schemaVersion: 1。');
  if (typeof value.id !== 'string' || !/^[a-z][a-z\d-]{0,47}$/.test(value.id))
    throw new Error('主题 id 格式不正确。');
  if (typeof value.name !== 'string' || !value.name.trim() || value.name.length > 40)
    throw new Error('主题名称必须为 1～40 个字符。');
  if (typeof value.description !== 'string' || value.description.length > 160)
    throw new Error('主题描述不能超过 160 个字符。');
  const a = value.appearance;
  if (
    !record(a) ||
    !['paper', 'waves', 'none'].includes(String(a.texture)) ||
    (a.background !== undefined && !themeBackgrounds.includes(a.background as ThemeBackground)) ||
    !['sans', 'serif'].includes(String(a.headingFont)) ||
    (a.bodyFont !== undefined && !['sans', 'serif'].includes(String(a.bodyFont))) ||
    typeof a.radius !== 'number' ||
    !Number.isFinite(a.radius) ||
    a.radius < 0 ||
    a.radius > 16
  ) {
    throw new Error('主题外观设置不正确：圆角应为 0～16，纹理和字体请参考示例。');
  }
  const reference =
    typeof value.reference === 'string' &&
    /^https:\/\//.test(value.reference) &&
    value.reference.length <= 300
      ? value.reference
      : undefined;
  const light = palette(value.light);
  // 迁移旧纸间的近白悬停色，缓存和首屏快照也能立即生效；保留其他自定义配色。
  if (value.id === 'zyunt-paper' && light.surfaceHover.toLowerCase() === '#fffdf8')
    light.surfaceHover = '#efe4d2';
  return {
    schemaVersion: 1,
    id: value.id,
    name: value.name.trim(),
    description: value.description,
    ...(reference ? { reference } : {}),
    appearance: {
      texture: a.texture as ThemeDefinition['appearance']['texture'],
      // 旧缓存立即获得对应背景；自定义配置可以显式指定 none。
      background:
        (a.background as ThemeBackground | undefined) ??
        (value.id === 'github' && a.texture === 'none'
          ? 'grid'
          : value.id === 'nord' && a.texture === 'none'
            ? 'aurora'
            : (a.texture as ThemeBackground)),
      radius: a.radius,
      headingFont: a.headingFont as 'sans' | 'serif',
      // 旧版纸间缓存只有标题字体，迁移为同一套全站字体，无需重新下载。
      ...(a.bodyFont !== undefined || value.id === 'zyunt-paper'
        ? { bodyFont: (a.bodyFont ?? a.headingFont) as 'sans' | 'serif' }
        : {}),
    },
    light,
    dark: palette(value.dark),
  };
}

export function normalizeThemeUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error('请输入完整的 GitHub JSON 链接。');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    throw new Error('主题链接必须使用 HTTPS。');
  if (url.hostname === 'github.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 5 || parts[2] !== 'blob')
      throw new Error('请粘贴 GitHub 中 JSON 文件的链接。');
    url = new URL(
      `https://raw.githubusercontent.com/${parts[0]}/${parts[1]}/${parts.slice(3).join('/')}`,
    );
  }
  const allowed =
    url.hostname === 'raw.githubusercontent.com' ||
    url.hostname === 'gist.githubusercontent.com' ||
    (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/gh/'));
  if (!allowed || !url.pathname.endsWith('.json'))
    throw new Error('支持 GitHub 文件链接、Raw 链接或 jsDelivr /gh/ 下的 JSON 文件。');
  url.hash = '';
  return url.toString();
}

export function selectionKey(selection: ThemeSelection): string {
  return selection.preset === 'github' ? `github:${selection.url}` : selection.preset;
}
