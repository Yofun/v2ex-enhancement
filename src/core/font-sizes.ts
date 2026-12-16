export const fontFields = {
  list: { label: '列表标题', min: 12, max: 24, initial: 16 },
  title: { label: '帖子标题', min: 16, max: 36, initial: 24 },
  body: { label: '正文与附言', min: 12, max: 26, initial: 16 },
  reply: { label: '回复与楼中楼', min: 12, max: 26, initial: 16 },
  editor: { label: '编辑器', min: 12, max: 26, initial: 14 },
  posterTitle: { label: '帖子标题', min: 20, max: 40, initial: 30 },
  posterBody: { label: '正文与附言', min: 14, max: 28, initial: 19 },
  posterReply: { label: '回复与楼中楼', min: 14, max: 28, initial: 19 },
};

export type FontField = keyof typeof fontFields;
export type FontSizes = Partial<Record<FontField, number>>;

// 本地与云端的旧配置可能不含字号，写入 CSS 前只接受范围内的数值。
export function fontSize(sizes: FontSizes | undefined, key: FontField) {
  const { min, max, initial } = fontFields[key];
  const value = sizes?.[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) return initial;
  return Math.min(max, Math.max(min, Math.round(value)));
}
