import { parsePagePostList } from '@/parsers/post-list';

/** 给原生列表一个稳定的更新区域，保留分类栏、React 挂载点和底部导航。 */
export function prepareHomeTopics(box: HTMLElement): HTMLElement {
  const region = document.createElement('div');
  region.id = 'v2n-home-topics';
  const items = [...box.querySelectorAll<HTMLElement>(':scope > .item')];
  // 关注列表为空时，保留原站的空态文案；“更多主题”仍留在区域外。
  const content = items.length
    ? items
    : [...box.querySelectorAll<HTMLElement>(':scope > .inner')].filter(
        (el) => !el.querySelector('a[href="/recent"]'),
      );
  if (content[0]) content[0].before(region);
  else box.append(region);
  region.append(...content);
  return region;
}

/** 先校验和解析新列表，成功后一次性替换，网络失败时保留旧内容。 */
export async function refreshHomeTopics(
  region: HTMLElement,
  url: string,
  signal: AbortSignal,
): Promise<number> {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-cache', signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const tabs = page.querySelector('#Main > .box #Tabs');
  const box = tabs?.closest('.box');
  const selected = tabs?.querySelector<HTMLAnchorElement>('a.tab_current[href]');
  const requested = new URL(url);
  const selectedTab = selected
    ? new URL(selected.getAttribute('href')!, url).searchParams.get('tab')
    : null;
  if (!box || !selected || selectedTab !== requested.searchParams.get('tab')) {
    throw new Error('返回的页面不是当前分类的帖子列表');
  }
  const items = [...box.querySelectorAll<HTMLElement>(':scope > .item')];
  if (items.some((item) => !item.querySelector('.item_title a[href]'))) {
    throw new Error('帖子列表结构不完整');
  }
  parsePagePostList(items);
  signal.throwIfAborted();
  if (!region.isConnected) throw new DOMException('列表已卸载', 'AbortError');
  if (items.length) region.replaceChildren(...items);
  else {
    const empty = document.createElement('div');
    empty.className = 'inner v2n-home-empty';
    empty.textContent = '当前分类暂无主题';
    region.replaceChildren(empty);
  }
  return items.length;
}
