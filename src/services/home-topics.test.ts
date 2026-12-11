import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareHomeTopics, refreshHomeTopics } from './home-topics';

const url = () => new URL('/?tab=tech', location.href).href;
const item = (id: number, title: string) =>
  `<div class="cell item"><span class="item_title"><a href="/t/${id}">${title}</a></span></div>`;
const page = (items: string, tab = 'tech') =>
  `<div id="Main"><div class="box"><div id="Tabs"><a class="tab_current" href="/?tab=${tab}">分类</a></div>${items}</div></div>`;
let region: HTMLElement;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  document.body.innerHTML = `<div id="Top">导航</div><div id="Rightbar">账号</div><div class="box"><div class="post-item"><div id="Tabs">分类</div></div><section id="app"></section>${item(100, '旧帖子')}<div class="inner"><a href="/recent">更多主题</a></div></div>`;
  region = prepareHomeTopics(document.querySelector('.box')!);
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('首页列表局部刷新', () => {
  it('只更新帖子区域，保留导航、账号、React 根节点和底部入口，并规范化新帖子链接', async () => {
    const app = document.getElementById('app');
    const account = document.getElementById('Rightbar');
    const tabs = document.getElementById('Tabs');
    const footer = document.querySelector('a[href="/recent"]');
    const signal = new AbortController().signal;
    fetchMock.mockResolvedValue(new Response(page(item(200, '新帖子'))));
    expect(await refreshHomeTopics(region, url(), signal)).toBe(1);
    expect(fetchMock).toHaveBeenCalledWith(url(), {
      credentials: 'same-origin',
      cache: 'no-cache',
      signal,
    });
    expect(region.textContent).toBe('新帖子');
    expect(region.querySelector('.id_200.post-item')?.getAttribute('data-href')).toContain(
      '/t/200',
    );
    expect(document.getElementById('app')).toBe(app);
    expect(document.getElementById('Rightbar')).toBe(account);
    expect(document.getElementById('Tabs')).toBe(tabs);
    expect(document.querySelector('a[href="/recent"]')).toBe(footer);
  });

  it.each([
    [503, page(item(200, '新帖子'))],
    [200, '<div id="Main">请先登录</div>'],
    [200, page(item(200, '错误分类'), 'members')],
    [200, page('<div class="item">结构不完整</div>')],
  ])('请求失败或页面不匹配时保留旧列表：HTTP %s', async (status, html) => {
    fetchMock.mockResolvedValue(new Response(html, { status }));
    const previous = region.innerHTML;
    await expect(refreshHomeTopics(region, url(), new AbortController().signal)).rejects.toThrow();
    expect(region.innerHTML).toBe(previous);
  });

  it('空分类可以刷新出新帖子，之后也能再次变为空态', async () => {
    region.replaceChildren();
    fetchMock.mockResolvedValue(new Response(page(item(200, '新帖子'))));
    await refreshHomeTopics(region, url(), new AbortController().signal);
    expect(region.querySelector('.item')).not.toBeNull();
    fetchMock.mockResolvedValue(new Response(page('')));
    expect(await refreshHomeTopics(region, url(), new AbortController().signal)).toBe(0);
    expect(region.textContent).toBe('当前分类暂无主题');
    expect(region.querySelector('.item')).toBeNull();
  });

  it('原站空态归入列表区域，但保留“更多主题”入口', () => {
    const box = document.createElement('div');
    box.innerHTML =
      '<div class="post-item">分类</div><div class="inner">尚无关注主题</div><div class="inner"><a href="/recent">更多主题</a></div>';
    const emptyRegion = prepareHomeTopics(box);
    expect(emptyRegion.textContent).toBe('尚无关注主题');
    expect(emptyRegion.querySelector('a[href="/recent"]')).toBeNull();
  });

  it('取消中的请求即使返回成功也不再覆盖列表', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(async () => {
      controller.abort();
      return new Response(page(item(200, '迟到的帖子')));
    });
    await expect(refreshHomeTopics(region, url(), controller.signal)).rejects.toThrow();
    expect(region.textContent).toBe('旧帖子');
  });
});
