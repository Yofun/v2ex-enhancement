import { describe, expect, it } from 'vitest';

import { getDefaultConfig } from './constants';
import { fontSize } from './font-sizes';

describe('分区字号', () => {
  it('旧配置和新配置中正文与回复默认同号', () => {
    for (const sizes of [undefined, getDefaultConfig().fontSizes]) {
      expect(fontSize(sizes, 'body')).toBe(16);
      expect(fontSize(sizes, 'reply')).toBe(16);
      expect(fontSize(sizes, 'posterBody')).toBe(19);
      expect(fontSize(sizes, 'posterReply')).toBe(19);
    }
  });

  it('约束异常配置并保留未设置区域的默认值', () => {
    const sizes = { body: 100, reply: -1, list: NaN, title: 23.6 };
    expect(fontSize(sizes, 'body')).toBe(26);
    expect(fontSize(sizes, 'reply')).toBe(12);
    expect(fontSize(sizes, 'list')).toBe(16);
    expect(fontSize(sizes, 'title')).toBe(24);
    expect(fontSize(sizes, 'posterBody')).toBe(19);
  });
});
