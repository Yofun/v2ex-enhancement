import type { Post, Reply } from '@/core/types';

import css from './poster.scss?inline';
import { type ExportTheme, landscape, themes } from './themes';

export interface FloorRange {
  from: number;
  to: number;
}

// 沿用详情页已解析的楼中楼关系。所选范围外的父楼不导出，子楼独立展示。
export function selectReplies(post: Post, range: FloorRange) {
  const selected = post.replyList.filter((r) => r.floor >= range.from && r.floor <= range.to);
  const remaining = new Map(selected.map((r) => [r.floor, r]));
  const result: { reply: Reply; depth: number }[] = [];
  function visit(item: Reply, depth: number) {
    const reply = remaining.get(item.floor);
    if (reply) {
      result.push({ reply, depth });
      remaining.delete(item.floor);
    }
    for (const child of item.children) visit(child, reply ? Math.min(3, depth + 1) : 0);
  }
  for (const root of post.nestedReplies) visit(root, 0);
  // 原站的部分 @ 回复没有进入楼中楼树，也要保留。
  for (const reply of remaining.values()) result.push({ reply, depth: 0 });
  return result;
}

function element(tag: string, className = '', text = '') {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}

function body(source: ParentNode) {
  const copy = element('div', 'body');
  // 只重建正文排版，丢弃页面样式、事件、可交互控件和非正文资源。
  function append(parent: Element, node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(node.textContent ?? '');
      return;
    }
    if (!(node instanceof Element)) return;
    const tag = node.localName;
    if (
      [
        'script',
        'style',
        'iframe',
        'form',
        'button',
        'input',
        'object',
        'svg',
        'template',
        'noscript',
      ].includes(tag)
    )
      return;
    if (tag === 'img') {
      const img = document.createElement('img');
      img.dataset.src = node.getAttribute('src') ?? '';
      img.alt = node.getAttribute('alt') || '图片';
      parent.append(img);
      return;
    }
    const keep =
      /^(div|p|a|span|br|hr|strong|b|i|em|u|del|s|sup|sub|h[1-6]|blockquote|code|pre|ul|ol|li|table|thead|tbody|tr|td|th)$/;
    const target = keep.test(tag) ? element(tag) : parent;
    if (target !== parent) parent.append(target);
    node.childNodes.forEach((child) => append(target, child));
  }
  source.childNodes.forEach((node) => append(copy, node));
  return copy;
}

function author(name: string, avatar?: string, op = false) {
  const row = element('div', op ? 'byline' : 'meta');
  const pic = document.createElement('img');
  pic.className = 'pic';
  pic.alt = name.slice(0, 1);
  pic.dataset.src = avatar || '';
  row.append(pic, element('b', '', name));
  return row;
}

export function makePoster(post: Post, theme: ExportTheme, range?: FloorRange) {
  const root = element('article', theme);
  for (const [prop, value] of Object.entries(themes[theme]))
    root.style.setProperty('--' + prop, value);
  const top = element('header');
  top.innerHTML = landscape(theme);
  top.append(element('b', '', 'V2EX'), element('span', '', post.node.title));
  const main = element('main');
  const byline = author(
    post.member.username || post.username,
    post.member.avatar_large || post.member.avatar_normal,
    true,
  );
  const date = post.createDate?.match(/^(\d{4})-(\d+)-(\d+)/);
  byline.append(
    element(
      'time',
      '',
      date ? `${date[1]} 年 ${Number(date[2])} 月 ${Number(date[3])} 日` : post.createDateAgo,
    ),
  );
  main.append(element('h1', '', post.title), byline);
  const template = document.createElement('template');
  template.innerHTML = post.headerTemplate;
  const sections = template.content.querySelectorAll('.topic_content');
  if (!sections.length && post.content_rendered) {
    template.innerHTML = post.content_rendered;
    main.append(body(template.content));
  }
  let count = 0;
  for (const section of sections) {
    const content = body(section);
    if (section.closest('.subtle')) {
      const paper = element('div', 'paper');
      paper.append(element('b', '', `第 ${++count} 条附言`), content);
      main.append(paper);
    } else main.append(content);
  }
  if (range) {
    const replies = selectReplies(post, range);
    if (!replies.length) throw new Error('这个范围没有已加载的回复，请调整楼层。');
    main.append(element('h2', 'replies', '帖子回复'));
    for (const { reply, depth } of replies) {
      const comment = element('div', depth ? 'comment nested' : 'comment');
      if (depth) comment.style.marginLeft = 38 * depth + 'px';
      const meta = author(reply.username, reply.avatar);
      if (reply.username === post.member.username) meta.append(element('span', 'badge', '楼主'));
      meta.append(element('small', '', '#' + reply.floor));
      template.innerHTML = reply.reply_content;
      comment.append(meta, body(template.content));
      main.append(comment);
    }
  }
  const footer = element('div', 'signature');
  footer.innerHTML =
    '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14l4-4M8 11l-3 3a4 4 0 0 0 6 6l3-3m2-4 3-3a4 4 0 0 0-6-6l-3 3"/></svg>原帖</span>';
  footer.append(element('b', '', 'v2ex.com/t/' + post.id));
  main.append(footer);
  root.append(element('style', '', css), top, main);
  return root;
}
