import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { createPortal } from 'react-dom';

import { Icon } from '@/components/base/icon';
import { session } from '@/core/session';
import { usePageScrollLock } from '@/hooks/use-page-scroll-lock';
import { startNodeSidebarTheme } from '@/services/node-sidebar-theme';

import { useApp } from './app-context';
import { readActiveTab, readFollowLink, readNodeLinks, readSavedNodes } from './compact-navigation';

/** 复用宿主节点和账号数据；React 只接管新增导航，不替换原生主题列表和右栏。 */
export function CompactShell() {
  const { config, isLogin } = useApp();
  const enabled = config.homeTheme !== false;
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hosts] = useState(() => {
    const nav = document.createElement('nav');
    nav.className = 'v2n-top-nav';
    nav.setAttribute('aria-label', '主导航');
    const notice = document.createElement('span');
    notice.className = 'v2n-header-notice';
    const directory = [...document.querySelectorAll<HTMLElement>('#Main > .box')].find(
      (box) =>
        box.querySelector('a[href="/planes"]') &&
        box.querySelectorAll('a[href^="/go/"]').length > 20,
    );
    const groups = directory
      ? [...directory.querySelectorAll('tr')]
          .map((row) => ({
            title: row.querySelector('td')?.textContent?.trim() ?? '',
            nodes: readNodeLinks(row, 'a[href]'),
          }))
          .filter((group) => group.nodes.length)
      : [];
    const primary = readSavedNodes(document);
    const suggested = readNodeLinks(document, '#SecondaryTabs a[href], #Rightbar a[href]');
    return {
      left: document.getElementById('Leftbar'),
      search: document.getElementById('search-container'),
      tools: document.querySelector('.tools'),
      nav,
      notice,
      directory,
      groups,
      nodes: (primary.length ? primary : suggested).slice(0, 8),
      savedNodes: primary.length > 0,
      pathname: location.pathname,
      tab: readActiveTab(document),
      follow: readFollowLink(document),
    };
  });
  const [unread, setUnread] = useState(0);
  const open = enabled && directoryOpen;
  usePageScrollLock(open);

  useEffect(() => {
    if (enabled) return startNodeSidebarTheme();
  }, [enabled]);

  useLayoutEffect(() => {
    if (!enabled) return;
    hosts.search?.before(hosts.nav);
    const input = hosts.search?.querySelector('input');
    const placeholder = input?.getAttribute('placeholder') ?? null;
    const label = input?.getAttribute('aria-label') ?? null;
    if (input && !placeholder) input.setAttribute('placeholder', '搜索 V2EX');
    if (input && !label) input.setAttribute('aria-label', '搜索 V2EX');
    const signout = [...(hosts.tools?.querySelectorAll<HTMLAnchorElement>('a.top') ?? [])].find(
      (a) => /^(登出|退出)$/.test(a.textContent?.trim() ?? ''),
    );
    signout?.classList.add('v2n-signout');
    if (isLogin) hosts.tools?.prepend(hosts.notice);
    hosts.directory?.setAttribute('data-v2n-node-directory', '');
    return () => {
      hosts.nav.remove();
      hosts.notice.remove();
      hosts.directory?.removeAttribute('data-v2n-node-directory');
      signout?.classList.remove('v2n-signout');
      if (input) {
        if (placeholder === null) input.removeAttribute('placeholder');
        else input.setAttribute('placeholder', placeholder);
        if (label === null) input.removeAttribute('aria-label');
        else input.setAttribute('aria-label', label);
      }
    };
  }, [enabled, hosts, isLogin]);

  useEffect(() => {
    const rightbar = document.getElementById('Rightbar');
    if (!enabled || !isLogin || !rightbar) return;
    const update = () => {
      const link = rightbar.querySelector('a[href="/notifications"]');
      setUnread(Number(link?.textContent?.match(/[\d,]+/)?.[0].replaceAll(',', '') ?? 0));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(rightbar, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [enabled, isLogin]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!enabled) return null;
  const username = session.user.username;
  const current = (path: string) => hosts.pathname === path;
  return (
    <>
      {createPortal(
        <>
          <a
            href="/"
            aria-current={current('/') && hosts.tab !== hosts.follow.tab ? 'page' : undefined}
          >
            发现
          </a>
          <a href="/planes" aria-current={current('/planes') ? 'page' : undefined}>
            节点
          </a>
          {isLogin && (
            <a
              href={hosts.follow.href}
              aria-current={current('/') && hosts.tab === hosts.follow.tab ? 'page' : undefined}
            >
              关注
            </a>
          )}
        </>,
        hosts.nav,
      )}
      {isLogin &&
        createPortal(
          <a
            href="/notifications"
            aria-label={`通知，${unread} 条未读`}
            className="v2n-notification-link"
          >
            <Icon icon="ph:bell" />
            {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
          </a>,
          hosts.notice,
        )}
      {hosts.left &&
        createPortal(
          <nav className="v2n-sidebar" aria-label="社区导航">
            <div className="v2n-nav-caption">探索社区</div>
            <a
              href="/"
              aria-current={current('/') && hosts.tab !== hosts.follow.tab ? 'page' : undefined}
            >
              <Icon icon="ph:compass" />
              发现
            </a>
            <a href="/recent" aria-current={current('/recent') ? 'page' : undefined}>
              <Icon icon="ph:chat-circle" />
              最新主题
            </a>
            {isLogin && (
              <>
                <a href="/my/topics" aria-current={current('/my/topics') ? 'page' : undefined}>
                  <Icon icon="ph:star" />
                  我的收藏
                </a>
                <a
                  href={`/member/${username}/replies`}
                  aria-current={current(`/member/${username}/replies`) ? 'page' : undefined}
                >
                  <Icon icon="ph:chat-circle" />
                  我的回复
                </a>
              </>
            )}
            {hosts.nodes.length > 0 && (
              <>
                <div className="v2n-nav-caption v2n-nav-section">
                  {hosts.savedNodes ? '收藏节点' : '发现节点'}
                </div>
                {hosts.nodes.map((node) => (
                  <a
                    className="v2n-node-link"
                    href={node.href}
                    key={node.href}
                    aria-current={current(node.href) ? 'page' : undefined}
                  >
                    <i aria-hidden="true" />
                    {node.title}
                  </a>
                ))}
              </>
            )}
            <button
              type="button"
              className="v2n-all-nodes"
              onClick={() => setDirectoryOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls="v2n-node-directory-dialog"
            >
              浏览全部节点
              <Icon icon="ph:caret-right" />
            </button>
            <div className="v2n-sidebar-note">
              <strong>想法，在这里相遇。</strong>
              <p>一个关于分享和探索的地方。</p>
            </div>
          </nav>,
          hosts.left,
        )}
      {createPortal(
        <dialog
          id="v2n-node-directory-dialog"
          ref={dialogRef}
          className="v2n-node-dialog"
          aria-labelledby="v2n-node-dialog-title"
          onCancel={() => setDirectoryOpen(false)}
          onClose={() => setDirectoryOpen(false)}
          onClick={(e) => {
            if (e.target !== e.currentTarget) return;
            const rect = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < rect.left ||
              e.clientX > rect.right ||
              e.clientY < rect.top ||
              e.clientY > rect.bottom
            )
              setDirectoryOpen(false);
          }}
        >
          <header>
            <div>
              <h2 id="v2n-node-dialog-title">探索节点</h2>
              <p>从一个共同的兴趣开始。</p>
            </div>
            <button type="button" aria-label="关闭节点导航" onClick={() => setDirectoryOpen(false)}>
              <Icon icon="ph:x" />
            </button>
          </header>
          <div className="v2n-node-groups">
            {hosts.groups.length ? (
              hosts.groups.map((group, i) => (
                <section key={i}>
                  <h3>{group.title}</h3>
                  <div>
                    {group.nodes.map((node) => (
                      <a href={node.href} key={node.href}>
                        {node.title}
                      </a>
                    ))}
                  </div>
                </section>
              ))
            ) : (
              <p>
                更多社区节点可在<a href="/planes">全部节点</a>中查看。
              </p>
            )}
          </div>
          <footer>
            <a href="/planes">
              查看全部节点
              <Icon icon="ph:arrow-square-out" />
            </a>
          </footer>
        </dialog>,
        document.body,
      )}
    </>
  );
}
