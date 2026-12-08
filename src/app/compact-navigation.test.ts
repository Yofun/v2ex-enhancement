import { beforeEach, describe, expect, it } from 'vitest';

import { readActiveTab, readFollowLink, readNodeLinks, readSavedNodes } from './compact-navigation';

describe('宿主导航兼容', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('同时读取旧版链接和新版 Web Component 的收藏节点，去重并保留真实名称', () => {
    document.body.innerHTML = `<div id="nodes-sidebar"><a href="${location.origin}/go/programmer">程序员</a><node-sidebar nodename="programmer" nodetitle="程序员"></node-sidebar><node-sidebar nodename="create" nodetitle="分享创造"></node-sidebar></div>`;
    expect(readSavedNodes(document)).toEqual([
      { href: '/go/programmer', title: '程序员' },
      { href: '/go/create', title: '分享创造' },
    ]);
  });

  it('忽略外站节点链接、空白标题和无效节点名', () => {
    document.body.innerHTML =
      '<div id="nodes-sidebar"><a href="https://example.com/go/fake">外站</a><a href="/go/empty"> </a><node-sidebar nodename="../x" nodetitle="无效"></node-sidebar></div>';
    expect(readSavedNodes(document)).toEqual([]);
    expect(readNodeLinks(document, 'a')).toEqual([]);
  });

  it('关注导航使用宿主实际入口，兼容不同版本的 tab 参数', () => {
    document.body.innerHTML = '<div id="Tabs"><a href="/?tab=members">关注</a></div>';
    expect(readFollowLink(document)).toEqual({ href: '/?tab=members', tab: 'members' });
    document.querySelector('a')!.href = '/?tab=following';
    expect(readFollowLink(document)).toEqual({ href: '/?tab=following', tab: 'following' });
  });

  it('地址没有 tab 时，从宿主读取记住的关注分类', () => {
    document.body.innerHTML =
      '<div id="Tabs"><a class="tab_current" href="/?tab=members">关注</a></div>';
    expect(readActiveTab(document)).toBe('members');
  });
});
