export interface NodeLink {
  href: string;
  title: string;
}

/** 首页会记住上次分类，地址没有 tab 时以宿主选中项为准。 */
export function readActiveTab(root: ParentNode): string | null {
  const explicit = new URLSearchParams(location.search).get('tab');
  if (explicit) return explicit;
  const active = root.querySelector<HTMLAnchorElement>('#Tabs a.tab_current[href]');
  if (!active) return null;
  const url = new URL(active.href, location.href);
  return url.origin === location.origin && url.pathname === '/'
    ? url.searchParams.get('tab')
    : null;
}

export function readNodeLinks(root: ParentNode, selector: string): NodeLink[] {
  const nodes = new Map<string, NodeLink>();
  root.querySelectorAll<HTMLAnchorElement>(selector).forEach((a) => {
    const url = new URL(a.href, location.href);
    const title = a.textContent?.trim();
    if (url.origin !== location.origin || !url.pathname.startsWith('/go/') || !title) return;
    nodes.set(url.pathname, { href: url.pathname, title });
  });
  return [...nodes.values()];
}

/** 从公开属性读取新版 Web Component 收藏节点，不依赖其 Shadow DOM。 */
export function readSavedNodes(root: ParentNode): NodeLink[] {
  const nodes = new Map(
    readNodeLinks(root, '#nodes-sidebar a[href]').map((node) => [node.href, node]),
  );
  root.querySelectorAll('#nodes-sidebar node-sidebar[nodename]').forEach((card) => {
    const slug = card.getAttribute('nodename') ?? '';
    const title = card.getAttribute('nodetitle')?.trim();
    if (!/^[\w-]+$/.test(slug) || !title) return;
    const href = `/go/${slug}`;
    nodes.set(href, { href, title });
  });
  return [...nodes.values()];
}

export function readFollowLink(root: ParentNode): { href: string; tab: string } {
  for (const a of root.querySelectorAll<HTMLAnchorElement>('#Tabs a[href]')) {
    if (!/^(关注|我的关注)$/.test(a.textContent?.trim() ?? '')) continue;
    const url = new URL(a.href, location.href);
    const tab = url.searchParams.get('tab');
    if (url.origin === location.origin && url.pathname === '/' && tab) {
      return { href: url.pathname + url.search, tab };
    }
  }
  return { href: '/?tab=members', tab: 'members' };
}
