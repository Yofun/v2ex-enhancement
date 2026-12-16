import { describe, expect, it } from 'vitest';

import { getDefaultPost } from '@/core/constants';
import type { Reply } from '@/core/types';

import { groupComments, makePoster, selectReplies, splitPoster } from './poster';
import { dimensions } from './render';

const reply = (floor: number, children: Reply[] = []): Reply =>
  ({ floor, children, username: 'Demo', reply_content: '回复' + floor }) as Reply;
const post = getDefaultPost({
  id: '42',
  title: '示例 <标题>',
  href: '/t/42?once=private',
  headerTemplate:
    '<div class="topic_content"><p>正文 <code>test()</code></p><img src="/photo.png" onerror="bad()"><script>bad()</script></div><a>收藏</a><div class="subtle"><div class="topic_content">附言内容</div></div>',
  replyList: [reply(1), reply(2), reply(3), reply(4)],
  nestedReplies: [reply(1, [reply(2, [reply(3)])])],
});
describe('帖子长图', () => {
  it('导出独立使用长图字号，网页字号不影响它', () => {
    const card = makePoster(
      post,
      'night',
      { from: 1, to: 2 },
      {
        body: 24,
        reply: 14,
        posterTitle: 32,
        posterBody: 20,
        posterReply: 18,
      },
    );
    expect(card.style.getPropertyValue('--title-size')).toBe('32px');
    expect(card.style.getPropertyValue('--body-size')).toBe('20px');
    expect(card.style.getPropertyValue('--reply-size')).toBe('18px');
  });
  it('仅提取正文和附言，不带页面操作、脚本、私有链接参数和回复', () => {
    const card = makePoster(post, 'sunrise');
    expect(card.querySelector('h1')?.textContent).toBe(post.title);
    expect(card.querySelector('code')?.textContent).toBe('test()');
    expect(card.querySelector('.paper')?.textContent).toContain('附言内容');
    expect(card.querySelector('script,[onerror],.comment')).toBeNull();
    expect(card.innerHTML).not.toContain('private');
    expect(card.textContent).not.toContain('收藏');
    expect(card.querySelector('footer,.signature')?.textContent).toContain('v2ex.com/t/42');
  });
  it('截取楼层后保留子树，范围外父楼不导出，未入树的回复不会丢失', () => {
    const list = selectReplies(post, { from: 2, to: 4 });
    expect(list.map(({ reply, depth }) => [reply.floor, depth])).toEqual([
      [2, 0],
      [3, 1],
      [4, 0],
    ]);
    expect(makePoster(post, 'night', { from: 2, to: 3 }).querySelectorAll('.comment')).toHaveLength(
      2,
    );
  });
  it('超长图片限制长边，超过上限不截断', () => {
    expect(dimensions(1000)).toEqual({ width: 1080, height: 2000 });
    expect(dimensions(12000).height).toBeLessThanOrEqual(16384);
    expect(() => dimensions(17000)).toThrow(/限制/);
  });
  it('刚好占满时保留当前评论，超长单条评论独占一张', () => {
    expect(groupComments([192, 200, 9000, 100], 8000, 200)).toEqual([1, 1, 1, 1]);
    expect(groupComments([200, 400], 8100, 200)).toEqual([0, 2]);
  });
  it('分图保留完整楼中楼顺序和每页的来源，只在首张显示正文和附言', () => {
    const root = makePoster(post, 'night', { from: 1, to: 4 });
    document.createDocumentFragment().append(root);
    root.getBoundingClientRect = () => new DOMRect(0, 0, 540, 14000);
    for (const reply of root.querySelectorAll('.comment')) {
      reply.getBoundingClientRect = () => new DOMRect(0, 0, 476, 3000);
    }
    const pages = splitPoster(root);
    expect(
      pages.map((page) => [...page.querySelectorAll('.meta small')].map((el) => el.textContent)),
    ).toEqual([
      ['#1', '#2'],
      ['#3', '#4'],
    ]);
    expect(pages[0].querySelector('.paper')).not.toBeNull();
    expect(pages[1].querySelector('.paper,.byline')).toBeNull();
    pages.forEach((page, index) => {
      expect(page.querySelector('h1')?.textContent).toBe(post.title);
      expect(page.querySelector('.signature')?.textContent).toContain(`${index + 1} / 2`);
      expect(page.querySelector('.signature')?.textContent).toContain('v2ex.com/t/42');
    });
  });
});
