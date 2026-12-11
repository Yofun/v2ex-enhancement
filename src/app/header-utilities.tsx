import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { createPortal } from 'react-dom';

import { Icon } from '@/components/base/icon';
import { session } from '@/core/session';

import { useApp } from './app-context';

function linkIcon(link: HTMLAnchorElement): string {
  const path = new URL(link.href).pathname;
  if (/^(登出|退出)$/.test(link.textContent?.trim() ?? '')) return 'ph:sign-out';
  if (path === '/notes') return 'ph:notebook';
  if (path === '/planet') return 'ph:planet';
  if (path === '/settings') return 'ph:gear-six';
  return 'ph:user-circle';
}

function HeaderAccount({ tools }: { tools: HTMLElement }) {
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [links] = useState(() =>
    [...tools.querySelectorAll<HTMLAnchorElement>('a.top')].filter(
      (link) => !link.classList.contains('v2next-setting') && link.textContent?.trim() !== '首页',
    ),
  );

  useLayoutEffect(() => {
    const menu = menuRef.current!;
    // 移动原生链接，保留退出确认、once 参数以及站点绑定的处理函数。
    const originals = links.map((link) => {
      const marker = document.createComment('v2n-account-link');
      link.before(marker);
      menu.append(link);
      if (/^(登出|退出)$/.test(link.textContent?.trim() ?? ''))
        link.classList.add('v2n-account-exit');
      return { link, marker };
    });
    return () => {
      originals.forEach(({ link, marker }) => {
        link.classList.remove('v2n-account-exit');
        marker.replaceWith(link);
      });
    };
  }, [links]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!event.composedPath().includes(wrapRef.current!)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);

  const username = session.user.username;
  return (
    <div className="v2n-header-account" ref={wrapRef}>
      <button
        type="button"
        className="v2n-account-trigger"
        ref={triggerRef}
        aria-label={`${username} 的账号菜单`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          setOpen(true);
          requestAnimationFrame(() => menuRef.current?.querySelector('a')?.focus());
        }}
      >
        <span className="v2n-account-avatar">
          {session.user.avatar && !avatarFailed ? (
            <img src={session.user.avatar} alt="" onError={() => setAvatarFailed(true)} />
          ) : (
            username.slice(0, 1).toUpperCase()
          )}
        </span>
        <span className="v2n-account-name">{username}</span>
        <Icon icon="ph:caret-down" />
      </button>
      <nav
        id={id}
        ref={menuRef}
        className="v2n-account-menu"
        aria-label="账号导航"
        hidden={!open}
        onClick={(event) => {
          if ((event.target as Element).closest('a')) setOpen(false);
        }}
      />
      {links.map((link, index) =>
        createPortal(
          <Icon icon={linkIcon(link)} className="v2n-account-menu-icon" />,
          link,
          String(index),
        ),
      )}
    </div>
  );
}

export function HeaderUtilities({
  tools,
  search,
}: {
  tools: HTMLElement | null;
  search: HTMLElement | null;
}) {
  const { isLogin } = useApp();
  const [setting] = useState(() => tools?.querySelector<HTMLAnchorElement>('.v2next-setting'));

  useLayoutEffect(() => {
    if (!setting) return;
    const label = setting.getAttribute('aria-label');
    const title = setting.getAttribute('title');
    setting.classList.add('v2n-header-setting');
    setting.setAttribute('aria-label', '脚本设置');
    setting.setAttribute('title', '脚本设置');
    return () => {
      setting.classList.remove('v2n-header-setting');
      if (label === null) setting.removeAttribute('aria-label');
      else setting.setAttribute('aria-label', label);
      if (title === null) setting.removeAttribute('title');
      else setting.setAttribute('title', title);
    };
  }, [setting]);

  useEffect(() => {
    const input = search?.querySelector('input');
    const top = document.getElementById('Top');
    const shortcut = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing)
        return;
      const active = document.activeElement;
      if (
        active?.matches('input,textarea,select') ||
        (active instanceof HTMLElement && active.isContentEditable)
      )
        return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      event.preventDefault();
      input?.focus();
    };
    const scroll = () => top?.classList.toggle('v2n-header-scrolled', window.scrollY > 12);
    scroll();
    document.addEventListener('keydown', shortcut);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      document.removeEventListener('keydown', shortcut);
      window.removeEventListener('scroll', scroll);
      top?.classList.remove('v2n-header-scrolled');
    };
  }, [search]);

  return (
    <>
      {setting && createPortal(<Icon icon="ph:gear-six" />, setting)}
      {search &&
        createPortal(
          <kbd className="v2n-search-shortcut" aria-hidden="true">
            /
          </kbd>,
          search,
        )}
      {isLogin && tools && createPortal(<HeaderAccount tools={tools} />, tools)}
    </>
  );
}
