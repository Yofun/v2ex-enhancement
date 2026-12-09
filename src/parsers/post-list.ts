import { functions } from '@/utils/functions';

/** 解析列表页的主题：规范化链接并标记布局区域。 */
export function parsePagePostList(list: ArrayLike<Element>): void {
  Array.from(list).forEach((el) => {
    const itemDom = el as HTMLElement;
    const itemTitle = itemDom.querySelector('.item_title');
    if (!itemTitle) return;
    itemDom.classList.add('post-item');
    const a = itemTitle.querySelector('a');
    if (!a) return;
    const { href, id } = functions.parseA(a);
    a.href = href;
    const titleCell = a.closest('td');
    titleCell?.classList.add('v2n-topic-main');
    const avatarCell = itemDom.querySelector('.avatar')?.closest('td');
    avatarCell?.classList.add('v2n-topic-avatar');
    if (avatarCell?.nextElementSibling !== titleCell) {
      avatarCell?.nextElementSibling?.classList.add('v2n-topic-gap');
    }
    itemDom.querySelector('a[class^="count_"]')?.closest('td')?.classList.add('v2n-topic-count');
    itemDom.classList.add(`id_${id}`);
    itemDom.dataset['href'] = href;
  });

  // 清掉旧版本遗留的本地数据（其它脚本检测标记、已移除的卡片视图主题缓存）
  localStorage.setItem('d', '');
  localStorage.removeItem('cacheData');
}
