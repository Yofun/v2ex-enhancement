export const themes = {
  sunrise: {
    name: '朝晖',
    background: '#FFFAF1',
    ink: '#31271F',
    muted: '#866C56',
    accent: '#AC4926',
    line: '#E9D9C3',
    inset: '#F7EFDF',
  },
  night: {
    name: '星野',
    background: '#121D34',
    ink: '#EFF4FF',
    muted: '#A3B7D5',
    accent: '#91DCE1',
    line: '#31425F',
    inset: '#1D2B46',
  },
};
export type ExportTheme = keyof typeof themes;

// 缩略图和导出图共用同一幅矢量插画。
export function landscape(theme: ExportTheme) {
  const sunrise = theme === 'sunrise';
  const sky = sunrise
    ? `<circle cx="167" cy="52" r="31" fill="#f39357"/>
    <path d="M62 42q7-2 12 4 3-8 12-9m-2 19q5-2 10 3 3-6 10-7" fill="none" stroke="#985332" stroke-linecap="round" stroke-width="2.4"/>`
    : `<path d="M177 18a27 27 0 1 0 23 38 28 28 0 0 1-23-38" fill="#f9e7ac"/>
    <g fill="#d0f6ff"><path d="M121 23l2 8 8 2-8 2-2 8-2-8-8-2 8-2zm104 8 1 5 5 1-5 1-1 5-1-5-5-1 5-1z"/>
    <circle cx="85" cy="45" r="2"/><circle cx="149" cy="55" r="1.5"/><circle cx="207" cy="15" r="2"/><circle cx="55" cy="59" r="1.5"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 114" aria-hidden="true">${sky}
  <path fill="${sunrise ? '#f6d7aa' : '#314877'}" d="M0 114Q54 92 90 69T160 79L200 114Z"/>
  <path fill="${sunrise ? '#e6aa79' : '#39648a'}" d="M29 114Q118 100 162 72T231 61L260 46V114Z"/>
  <path fill="${sunrise ? '#cb7951' : '#4c8a9c'}" d="M102 114Q164 94 201 88T260 59V114Z"/>
  <path fill="${sunrise ? '#98543c' : '#235269'}" d="M0 114Q66 76 118 94T211 100L260 79V114Z"/></svg>`;
}
