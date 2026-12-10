export const THEME_BASE_URL =
  'https://raw.githubusercontent.com/Yofun/v2ex-enhancement/theme-configs';
export const THEME_DOCS_URL =
  'https://github.com/Yofun/v2ex-enhancement/blob/theme-configs/README.md';

// 这里只保留选择器元信息；完整配色在首次选择时从 GitHub 下载。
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
} as const;

export function isOfficialTheme(preset: string): preset is keyof typeof officialThemes {
  return Object.hasOwn(officialThemes, preset);
}

export function officialThemeUrl(preset: keyof typeof officialThemes): string {
  return `${THEME_BASE_URL}/${officialThemes[preset].file}`;
}
