import { session } from '@/core/session';
import { fetchBody } from '@/utils/dom';

export interface DailySigninState {
  status: 'checking' | 'signed' | 'unsigned' | 'unknown';
  days?: number;
}

export const SIGNIN_STORAGE_KEY = 'menu_clockInTime';
const listeners = new Set<() => void>();
let state: DailySigninState = { status: 'checking' };
let identity = '';
let revision = 0;
let cachedPage: Promise<HTMLElement> | undefined;
let pending = false;

// 沿用现有签到逻辑的 UTC 日期，避免浏览器时区不同导致日期记录不一致。
export function signinDay(now = new Date()): string {
  return `${now.getUTCFullYear()}/${now.getUTCMonth() + 1}/${now.getUTCDate()}`;
}

function publish(next: DailySigninState): void {
  if (state.status === next.status && state.days === next.days) return;
  state = next;
  listeners.forEach((listener) => listener());
}

function ensureIdentity(): void {
  const current = `${session.user.username}:${signinDay()}`;
  if (identity === current) return;
  identity = current;
  revision++;
  cachedPage = undefined;
  pending = false;
  publish({ status: 'checking' });
}

export function readDailySignin(root: ParentNode): DailySigninState {
  const main = root.querySelector('#Main');
  if (!main) return { status: 'unknown' };
  if (main.querySelector('input[value^="领取"]')) return { status: 'unsigned' };
  const text = main.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  if (main.querySelector('.fa-ok-sign') || /每日登录奖励已领取/.test(text) || text === '已领取') {
    const days = /已连续登录\s*(\d+)\s*天/.exec(text)?.[1];
    return { status: 'signed', ...(days ? { days: Number(days) } : {}) };
  }
  return { status: 'unknown' };
}

/** 只以服务器确认的结果更新状态；不把请求失败、登录页或点击动作当作成功。 */
export function recordDailySignin(root: ParentNode, day = signinDay()): DailySigninState {
  ensureIdentity();
  if (day !== signinDay()) return state;
  const next = readDailySignin(root);
  revision++;
  publish(next);
  if (next.status === 'signed') {
    try {
      localStorage.setItem(SIGNIN_STORAGE_KEY, day);
    } catch {
      /* 本地记录不可写不影响已确认的签到状态。 */
    }
  }
  return next;
}

/** 状态面板与自动签到共用同一个状态请求，避免同时请求签到页。 */
export function fetchDailySigninPage(refresh = false): Promise<HTMLElement> {
  ensureIdentity();
  if (cachedPage && (!refresh || pending)) return cachedPage;
  pending = true;
  const request = fetchBody(`${location.origin}/mission/daily`, {
    credentials: 'same-origin',
    signal: AbortSignal.timeout(10000),
  });
  cachedPage = request;
  void request.then(
    () => {
      if (cachedPage === request) pending = false;
    },
    () => {
      if (cachedPage === request) {
        pending = false;
        cachedPage = undefined;
      }
    },
  );
  return request;
}

export async function loadDailySignin(refresh = false): Promise<void> {
  ensureIdentity();
  if (!refresh && state.status === 'signed') return;
  const requestedIdentity = identity;
  const requestedRevision = revision;
  const day = signinDay();
  try {
    const body = await fetchDailySigninPage(refresh);
    // 自动签到可能先于查询完成，旧查询不能覆盖刚刚确认的成功状态。
    if (identity === requestedIdentity && revision === requestedRevision)
      recordDailySignin(body, day);
  } catch {
    if (identity === requestedIdentity && revision === requestedRevision)
      publish({ status: 'unknown' });
  }
}

export const getDailySigninState = (): DailySigninState => state;
export function subscribeDailySignin(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
