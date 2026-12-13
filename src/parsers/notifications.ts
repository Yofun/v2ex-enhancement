export type NoticeKind = 'reply' | 'mention' | 'thanks' | 'favorite' | 'other';

export interface Notice {
  id: string;
  kind: NoticeKind;
  author: string;
  profile?: string;
  avatar?: string;
  date: string;
  title?: string;
  href?: string;
  payload?: string;
  action: string;
  fallback?: string;
  deletion?: { id: string; token: string };
}

function describe(text: string, payload: string): [NoticeKind, string] {
  if (text.includes('提到了你')) return ['mention', '在回复中提到了你'];
  if (text.includes('回复了你'))
    return ['reply', text.includes('主题') ? '回复了你的主题' : '回复了你'];
  if (text.includes('感谢了你'))
    return ['thanks', payload || text.includes('回复') ? '感谢了你的回复' : '感谢了你的主题'];
  if (text.includes('收藏了你')) return ['favorite', '收藏了你的主题'];
  return ['other', ''];
}

/** 只从原站提示语判断类型，避免帖子标题、引用正文中的关键词干扰。 */
function parseNotice(cell: Element, index: number): Notice {
  const row = cell.cloneNode(true) as Element;
  const payloadNode = row.querySelector('.payload');
  const payload = payloadNode?.innerHTML.trim() ?? '';
  payloadNode?.remove();
  const remove = row.querySelector('[onclick*="deleteNotification"],a[href*="deleteNotification"]');
  const args = (remove?.getAttribute('onclick') || remove?.getAttribute('href'))?.match(
    /deleteNotification\(\s*['"]?(\d+)['"]?\s*,\s*['"]?([\w-]+)['"]?\s*\)/,
  );
  const deletion = args ? { id: args[1], token: args[2] } : undefined;
  if (deletion) remove?.remove();

  const topic = row.querySelector<HTMLAnchorElement>('a[href^="/t/"],a[href*="v2ex.com/t/"]');
  const members = [
    ...row.querySelectorAll<HTMLAnchorElement>('a[href^="/member/"],a[href*="v2ex.com/member/"]'),
  ];
  const user = members.find((a) => a.textContent?.trim()) ?? members[0];
  const author = user?.textContent?.trim() || user?.pathname.split('/').pop() || '';
  const avatar =
    row.querySelector<HTMLImageElement>('img.avatar,td img')?.getAttribute('src') ?? undefined;
  const date = row.querySelector('.ago,.snow,time,span[title]')?.textContent?.trim() ?? '';
  const fallback = row.innerHTML;
  topic?.remove();
  members.forEach((a) => a.remove());
  const [kind, action] = describe(row.textContent ?? '', payload);
  return {
    id: cell.id || deletion?.id || 'row-' + index,
    kind,
    author,
    avatar,
    date,
    action,
    deletion,
    profile: user?.getAttribute('href') ?? undefined,
    title: topic?.textContent?.trim(),
    href: topic?.getAttribute('href') ?? undefined,
    payload,
    fallback: kind === 'other' || !author ? fallback : undefined,
  };
}

export function parseNotices(root: Element): Notice[] {
  return Array.from(root.querySelectorAll(':scope > .cell'), parseNotice);
}

/** 仅在本页合并同一条回复的感谢，按最新一条出现的位置排列。 */
export function groupNotices(items: Notice[]): Notice[][] {
  const groups: Notice[][] = [];
  const replies = new Map<string, Notice[]>();
  for (const item of items) {
    if (item.kind === 'thanks' && item.href && item.payload && !item.fallback) {
      const key = JSON.stringify([item.href, item.payload]);
      const group = replies.get(key);
      if (group) {
        group.push(item);
        continue;
      }
      const first = [item];
      replies.set(key, first);
      groups.push(first);
    } else groups.push([item]);
  }
  return groups;
}
