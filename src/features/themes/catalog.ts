import butter from '../../../themes/butter-hatch.json';

export const THEME_BASE_URL =
  'https://raw.githubusercontent.com/Yofun/v2ex-enhancement/theme-configs';
export const THEME_DOCS_URL =
  'https://github.com/Yofun/v2ex-enhancement/blob/theme-configs/README.md';

// 手账插画随脚本发版，附带对应的基础配色；其他主题按需下载。
export const officialThemes = {
  'zyunt-paper': {
    id: 'zyunt-paper',
    name: '纸间',
    description: '宣纸 · 山水 · 宋体',
    background: 'paper',
    file: 'zyunt-paper.json',
    preview: ['#f4ecd8', '#fdfaf3', '#99501a', '#dacfbc'],
  },
  'github-classic': {
    id: 'github',
    name: 'GitHub',
    description: '中性灰 · 蓝光点阵',
    background: 'grid',
    file: 'github.json',
    preview: ['#f6f8fa', '#ffffff', '#0969da', '#d0d7de'],
  },
  nord: {
    id: 'nord',
    name: 'Nord',
    description: '冰蓝 · 极光远山',
    background: 'aurora',
    file: 'nord.json',
    preview: ['#eceff4', '#ffffff', '#4c6f96', '#ccd3dd'],
  },
  'butter-hatch': {
    id: butter.id,
    name: butter.name,
    description: butter.description,
    background: 'none',
    file: 'butter-hatch.json',
    preview: [
      butter.light.background,
      butter.light.surface,
      butter.light.accent,
      butter.light.border,
    ],
    bundled: butter,
  },
} as const;

export function isOfficialTheme(preset: string): preset is keyof typeof officialThemes {
  return Object.hasOwn(officialThemes, preset);
}

export function officialThemeUrl(preset: keyof typeof officialThemes): string {
  return `${THEME_BASE_URL}/${officialThemes[preset].file}`;
}
