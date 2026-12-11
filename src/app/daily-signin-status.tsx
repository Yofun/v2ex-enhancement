import { useEffect, useState, useSyncExternalStore } from 'react';

import { createPortal } from 'react-dom';

import { Icon } from '@/components/base/icon';
import {
  getDailySigninState,
  loadDailySignin,
  SIGNIN_STORAGE_KEY,
  subscribeDailySignin,
} from '@/services/daily-signin';

import { useApp } from './app-context';
import styles from './daily-signin-status.module.scss';

export function DailySigninStatus() {
  const { isLogin } = useApp();
  const state = useSyncExternalStore(subscribeDailySignin, getDailySigninState);
  const [host] = useState(() => {
    if (!isLogin) return null;
    const card = document
      .getElementById('Rightbar')
      ?.querySelector('a[href="/balance"]')
      ?.closest('.box');
    if (!card) return null;
    const element = document.createElement('div');
    element.className = styles.host;
    return { card, element };
  });

  useEffect(() => {
    if (!host) return;
    const activity = host.card.querySelector(':scope > #member-activity');
    if (activity) activity.before(host.element);
    else host.card.append(host.element);
    void loadDailySignin();
    const refresh = () => {
      if (!document.hidden) void loadDailySignin(true);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SIGNIN_STORAGE_KEY) refresh();
    };
    // 留在首页跨天，或者从手动签到页返回时，也同步当天的真实状态。
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          refresh();
          schedule();
        },
        86400000 - (Date.now() % 86400000) + 100,
      );
    };
    schedule();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      host.element.remove();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [host]);

  if (!host) return null;
  const signed = state.status === 'signed';
  const label = signed
    ? '今日已签到'
    : state.status === 'unsigned'
      ? '今日未签到'
      : state.status === 'checking'
        ? '查询中'
        : '查看状态';
  const hint = signed
    ? state.days
      ? `已连续签到 ${state.days} 天`
      : '今日登录奖励已领取'
    : state.status === 'unsigned'
      ? '打开签到页领取今日奖励'
      : '打开签到页查看每日签到状态';
  return createPortal(
    <div className={styles.row} data-daily-signin={state.status}>
      <span className={styles.caption}>
        <Icon
          icon={signed ? 'ph:check-circle' : 'ph:hand-heart'}
          className={signed ? styles.signed : undefined}
        />
        每日签到
      </span>
      <a
        href="/mission/daily"
        target="_blank"
        rel="noopener noreferrer"
        className={styles.status}
        title={hint}
        aria-label={`每日签到：${label}，${hint}`}
        onClick={(event) => event.stopPropagation()}
      >
        <span role="status" aria-live="polite">
          {label}
        </span>
        {signed && state.days !== undefined && <span className={styles.days}>{state.days} 天</span>}
        {!signed && <Icon icon="ph:caret-right" />}
      </a>
    </div>,
    host.element,
  );
}
