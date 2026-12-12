import { gmGetText } from '@/utils/gm';
import { injectStyle } from '@/utils/style';

import { isOfficialTheme, officialThemes, officialThemeUrl } from './catalog';
import type { ThemeDefinition, ThemePalette, ThemeSelection } from './schema';
import { normalizeThemeUrl, parseTheme, selectionKey } from './schema';

export const THEME_CACHE_KEY = 'v2n-theme-cache';
export const ACTIVE_THEME_KEY = 'v2n-active-theme';
const MAX_SIZE = 64 * 1024;
const CACHE_LIMIT = 8;

export function readThemeCache(): Record<string, ThemeDefinition> {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(THEME_CACHE_KEY) ?? '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const cache: Record<string, ThemeDefinition> = {};
    for (const [url, theme] of Object.entries(data).slice(-CACHE_LIMIT)) {
      try {
        cache[normalizeThemeUrl(url)] = parseTheme(theme);
      } catch {
        /* 跳过损坏条目。 */
      }
    }
    return cache;
  } catch {
    return {};
  }
}

function cacheTheme(url: string, theme: ThemeDefinition): void {
  const entries = Object.entries(readThemeCache()).filter(([key]) => key !== url);
  entries.push([url, theme]);
  try {
    localStorage.setItem(
      THEME_CACHE_KEY,
      JSON.stringify(Object.fromEntries(entries.slice(-CACHE_LIMIT))),
    );
  } catch {
    /* 无法缓存不阻止切换。 */
  }
}

export async function loadTheme(
  selection: ThemeSelection,
  refresh = false,
): Promise<ThemeDefinition | null> {
  if (selection.preset === 'default') return null;
  const official = isOfficialTheme(selection.preset) ? officialThemes[selection.preset] : null;
  const url = isOfficialTheme(selection.preset)
    ? officialThemeUrl(selection.preset)
    : normalizeThemeUrl(selection.url);
  if (!refresh) {
    const cached = readThemeCache()[url];
    if (cached && (!official || cached.id === official.id)) return cached;
    // 兼容以前内置纸间留下的快照，也可在缓存被清理后继续使用已选主题。
    try {
      const saved = JSON.parse(localStorage.getItem(ACTIVE_THEME_KEY) ?? 'null') as {
        selection: ThemeSelection;
        theme: unknown;
      } | null;
      if (saved && selectionKey(saved.selection) === selectionKey(selection)) {
        const theme = parseTheme(saved.theme);
        if (!official || theme.id === official.id) {
          cacheTheme(url, theme);
          return theme;
        }
      }
    } catch {
      /* 损坏快照不影响在线下载。 */
    }
    if (official && 'bundled' in official) return parseTheme(official.bundled);
  }
  const text = await gmGetText(url, { timeout: 10000, anonymous: true });
  if (new TextEncoder().encode(text).byteLength > MAX_SIZE)
    throw new Error('主题配置过大，请保持在 64 KB 以内。');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('下载的内容不是 JSON，请检查链接是否指向主题配置文件。');
  }
  const theme = parseTheme(data);
  if (official && theme.id !== official.id)
    throw new Error('下载的主题与所选主题不匹配，请稍后重试。');
  cacheTheme(url, theme);
  return theme;
}

function paletteCss(p: ThemePalette): string {
  const tokens: Record<string, string> = {
    '--color-main-bg': p.background,
    '--color-second-bg': p.surface,
    '--color-third-bg': p.surfaceAlt,
    '--color-item-bg': p.surface,
    '--color-swtich-bg': p.border,
    '--color-active': p.accent,
    '--color-on-active': p.onAccent,
    '--color-active-soft': p.accentSoft,
    '--color-font': p.textSecondary,
    '--color-gray': p.muted,
    '--color-font-8': p.textSecondary,
    '--color-font-3': `color-mix(in srgb, ${p.text} 45%, transparent)`,
    '--color-font-pure': p.text,
    '--color-input-bg': p.surface,
    '--color-input-border': p.border,
    '--color-input-border-hover': p.accent,
    '--color-radio-border': p.border,
    '--color-tooltip-bg': p.surface,
    '--color-tooltip-shadow': p.border,
    '--color-scrollbar': p.border,
    '--color-line': p.border,
    '--color-loading-1': `color-mix(in srgb, ${p.text} 12%, transparent)`,
    '--color-loading-2': p.text,
    '--color-floor': p.surfaceAlt,
    '--color-floor-font': p.muted,
    '--color-editor-toolbar': p.surfaceAlt,
    '--color-sp-btn-bg': p.surfaceAlt,
    '--color-call-list-bg': p.surfaceAlt,
    '--color-top-reply-wrap-bg': p.surfaceAlt,
    '--color-top-reply-wrap-line': p.border,
    '--v2n-card-bg': p.surface,
    '--v2n-card-hover': p.surfaceHover,
    '--v2n-card-alt': p.surfaceAlt,
    '--v2n-wave-color': p.wave,
    '--v2n-border': p.border,
    '--v2n-link': p.accent,
    '--v2n-danger': p.danger,
    '--v2n-success': p.success,
    '--v2n-warn': p.warning,
    '--v2n-header-bg': p.header,
    '--box-background-color': p.surface,
    '--box-background-alt-color': p.surfaceAlt,
    '--box-background-hover-color': p.surfaceHover,
    '--box-background-translucent-color': `color-mix(in srgb, ${p.surface} 90%, transparent)`,
    '--box-glass-color': `color-mix(in srgb, ${p.surface} 75%, transparent)`,
    '--box-thick-glass-color': `color-mix(in srgb, ${p.surface} 95%, transparent)`,
    '--box-foreground-color': p.text,
    '--box-border-color': p.border,
    '--box-border-hover-color': p.accent,
    '--box-border-focus-color': p.accent,
    '--link-color': p.accent,
    '--link-hover-color': p.text,
    '--link-visited-color': p.muted,
  };
  return Object.entries(tokens)
    .map(([key, value]) => `${key}:${value};`)
    .join('');
}

export function buildThemeCss(theme: ThemeDefinition): string {
  const { appearance: a } = theme;
  const fonts = {
    // 西文优先使用字面更饱满的 Georgia，汉字回退到宋体，避免同字号下英文显小。
    serif:
      theme.id === 'butter-hatch'
        ? 'Georgia,"PingFang SC","Microsoft YaHei",serif'
        : 'Georgia,"Noto Serif SC","Source Han Serif SC","Songti SC","STSong",serif',
    sans: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
  };
  const font = fonts[a.headingFont];
  const typography = a.bodyFont
    ? `html[data-v2n-theme]{--v2n-font-family:${fonts[a.bodyFont]};--code-font:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono","Courier New",monospace;}
html[data-v2n-theme] body{font-family:var(--v2n-font-family);}
html[data-v2n-theme] :is(button,input,select,textarea,.sl,.sls,.sll,.ml,.note,.note_editor,.new-title-input,.status_editor,.chevron){font-family:var(--v2n-font-family);}
html[data-v2n-theme] #search-container #search,html[data-v2n-theme] #q{font-family:var(--v2n-font-family);}
html.v2n-compact[data-v2n-theme] #Top #Logo::after,html.v2n-compact[data-v2n-theme] .v2n-notification-link span{font-family:var(--v2n-font-family);}
html[data-v2n-theme] #Tabs [style*="font-family"],html[data-v2n-theme] #Rightbar [style*="font-family"]{font-family:var(--v2n-font-family)!important;}
html[data-v2n-theme] :is(pre,code,kbd,samp,.mll,.mle,.ml.code,.token-token),html[data-v2n-theme] :where(pre,code,kbd,samp) *{font-family:var(--code-font);}`
    : '';
  const background = a.background ?? a.texture;
  return `html[data-v2n-theme]:not(.dark){${paletteCss(theme.light)}}
html[data-v2n-theme].dark{${paletteCss(theme.dark)}}
html[data-v2n-theme]{--v2n-radius:${a.radius}px;--box-border-radius:${a.radius}px;--v2n-heading-font:${font};--v2n-wave-opacity:${background === 'waves' ? '1' : '0'};}
html.v2n-compact[data-v2n-theme] #Top{background:var(--v2n-header-bg)!important;}
html.v2n-compact[data-v2n-theme] .box{border-radius:var(--v2n-radius)!important;}
html.v2n-compact[data-v2n-theme] #Rightbar .balance_area{background:var(--v2n-card-alt);color:var(--color-font-pure);text-shadow:none;}
html[data-v2n-theme] :is(.topic-link,.item_title,h1){font-family:var(--v2n-heading-font);}
${typography}
`;
}

export function applyTheme(theme: ThemeDefinition | null): void {
  let style = document.getElementById('v2n-appearance-theme') as HTMLStyleElement | null;
  if (!theme) {
    style?.remove();
    document.documentElement?.removeAttribute('data-v2n-theme');
    document.documentElement?.removeAttribute('data-v2n-theme-texture');
    document.documentElement?.removeAttribute('data-v2n-theme-background');
    return;
  }
  if (!style) {
    style = injectStyle('');
    style.id = 'v2n-appearance-theme';
  }
  style.textContent = buildThemeCss(theme);
  document.documentElement?.setAttribute('data-v2n-theme', theme.id);
  document.documentElement?.setAttribute('data-v2n-theme-texture', theme.appearance.texture);
  document.documentElement?.setAttribute(
    'data-v2n-theme-background',
    theme.appearance.background ?? theme.appearance.texture,
  );
}

export function rememberTheme(selection: ThemeSelection, theme: ThemeDefinition | null): void {
  try {
    if (theme) localStorage.setItem(ACTIVE_THEME_KEY, JSON.stringify({ selection, theme }));
    else localStorage.removeItem(ACTIVE_THEME_KEY);
  } catch {
    /* 本地存储受限时仍可在当前页面使用。 */
  }
}

/** document-start 从已验证的快照恢复；此处不发网络请求。 */
export function restoreTheme(): void {
  try {
    const text = localStorage.getItem(ACTIVE_THEME_KEY);
    if (!text || text.length > MAX_SIZE) return;
    const saved = JSON.parse(text) as { selection: ThemeSelection; theme: unknown };
    if (!isOfficialTheme(saved.selection.preset) && saved.selection.preset !== 'github') return;
    if (saved.selection.preset === 'github') normalizeThemeUrl(saved.selection.url);
    applyTheme(parseTheme(saved.theme));
  } catch {
    /* 忽略损坏快照，启动后按当前用户设置重新加载。 */
  }
}
