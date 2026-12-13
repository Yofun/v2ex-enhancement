import { describe, expect, it } from 'vitest';

import { groupNotices, parseNotices } from './notifications';

function parse(html: string) {
  const container = document.createElement('div');
  container.innerHTML = html;
  return parseNotices(container);
}

function thanks(id: number, floor = 4, reply = '我的内容') {
  return `<div class="cell" id="n_${id}">
  <a href="/member/user${id}"><img class="avatar" src="/avatar.png"></a>
  <span class="fade"><a href="/member/user${id}">user${id}</a> 感谢了你在主题 ›
  <a href="/t/123#reply${floor}">回复了你</a> 里的回复</span>
  <span class="snow">今天</span>
  <a onclick="deleteNotification(${id}, '1234')">删除</a>
  <div class="payload">${reply}</div></div>`;
}

describe('系统提醒', () => {
  it('保留原始楼层、作者、时间和独立删除参数，忽略正文和标题的类型关键词', () => {
    const [item] = parse(thanks(7, 42, '<a href="/member/other">提到了你</a>'));
    expect(item).toMatchObject({
      id: 'n_7',
      kind: 'thanks',
      author: 'user7',
      profile: '/member/user7',
      avatar: '/avatar.png',
      date: '今天',
      href: '/t/123#reply42',
      title: '回复了你',
      deletion: { id: '7', token: '1234' },
      payload: '<a href="/member/other">提到了你</a>',
    });
  });
  it('仅合并同一楼层、同一内容的感谢，保持最新提醒排序', () => {
    const items = parse(
      thanks(5) + thanks(4, 2) + thanks(3) + thanks(2, 4, '另一条回复') + thanks(1, 4, ''),
    );
    expect(groupNotices(items).map((group) => group.map((i) => i.id))).toEqual([
      ['n_5', 'n_3'],
      ['n_4'],
      ['n_2'],
      ['n_1'],
    ]);
  });
  it('区分提及和收藏，对未识别的系统消息保留原内容', () => {
    const items =
      parse(`<div class="cell"><a href="/member/Dawn">Dawn</a> 在回复 <a href="/t/1">感谢了你</a> 时提到了你</div>
   <div class="cell"><a href="/member/Dawn">Dawn</a> 收藏了你的主题 <a href="/t/2">新主题</a></div>
   <div class="cell">收到一条系统通知<a href="javascript:deleteNotification(9, 12)">删除</a></div>`);
    expect(items.map((i) => i.kind)).toEqual(['mention', 'favorite', 'other']);
    expect(items[2].fallback).toBe('收到一条系统通知');
    expect(items[2].deletion).toEqual({ id: '9', token: '12' });
  });
});
