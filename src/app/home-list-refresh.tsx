import { useEffect, useRef, useState } from 'react';

import { createPortal } from 'react-dom';

import { Icon } from '@/components/base/icon';
import { PageType } from '@/core/types';
import { refreshHomeTopics } from '@/services/home-topics';

import { useApp } from './app-context';
import { readActiveTab } from './compact-navigation';
import styles from './home-list-refresh.module.scss';

export function HomeListRefresh() {
  const { pageType } = useApp();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const mountedRef = useRef(true);
  const requestRef = useRef<AbortController | null>(null);
  const [host] = useState(() => {
    if (pageType !== PageType.Home) return null;
    const tabs = document.getElementById('Tabs');
    const region = document.getElementById('v2n-home-topics');
    if (!tabs || !region) return null;
    const url = new URL(location.href);
    url.hash = '';
    const tab = readActiveTab(document);
    if (tab) url.searchParams.set('tab', tab);
    return { tabs, region, url: url.href };
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current?.abort();
    };
  }, []);

  if (!host) return null;
  const refresh = async () => {
    if (requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setLoading(true);
    setFailed(false);
    host.region.setAttribute('aria-busy', 'true');
    try {
      await refreshHomeTopics(host.region, host.url, controller.signal);
    } catch {
      // 卸载主动取消时不显示失败提示；超时、权限变化和网络错误都可重试。
      if (mountedRef.current && host.region.isConnected) {
        setFailed(true);
      }
    } finally {
      window.clearTimeout(timeout);
      requestRef.current = null;
      host.region.removeAttribute('aria-busy');
      if (mountedRef.current && host.region.isConnected) setLoading(false);
    }
  };

  return createPortal(
    <span className={styles.actions}>
      {failed && (
        <span className={styles.error} role="alert" aria-label="帖子列表刷新失败，请重试">
          刷新失败
        </span>
      )}
      <button
        type="button"
        className={styles.refresh}
        onClick={() => void refresh()}
        disabled={loading}
        aria-label="刷新帖子列表"
        aria-busy={loading}
        title={loading ? '正在刷新帖子列表' : failed ? '刷新失败，点击重试' : '刷新帖子列表'}
      >
        <Icon icon="ph:arrow-clockwise" className={loading ? styles.spinning : undefined} />
      </button>
    </span>,
    host.tabs,
  );
}
