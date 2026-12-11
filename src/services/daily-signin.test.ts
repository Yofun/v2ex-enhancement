import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { session } from '@/core/session';
import { initSession } from '@/services/session-init';
import { fetchBody } from '@/utils/dom';

import {
  fetchDailySigninPage,
  getDailySigninState,
  loadDailySignin,
  readDailySignin,
  recordDailySignin,
  SIGNIN_STORAGE_KEY,
  signinDay,
  subscribeDailySignin,
} from './daily-signin';

vi.mock('@/utils/dom', () => ({ fetchBody: vi.fn() }));

const body = (main: string) =>
  new DOMParser().parseFromString(`<div id="Main">${main}</div>`, 'text/html').body;
const signed = () => body('<li class="fa fa-ok-sign"></li>每日登录奖励已领取 已连续登录 367 天');
const unsigned = () => body('<input type="button" value="领取 X 铜币">');
let user = 0;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-11T04:00:00Z'));
  initSession();
  session.user.username = `tester-${++user}`;
  localStorage.clear();
  vi.mocked(fetchBody).mockReset();
});

afterEach(() => vi.useRealTimers());

describe('每日签到状态', () => {
  it('从服务器页面识别已签到、连续天数、未签到和未知状态', () => {
    expect(readDailySignin(signed())).toEqual({ status: 'signed', days: 367 });
    expect(readDailySignin(unsigned())).toEqual({ status: 'unsigned' });
    expect(readDailySignin(body('请先登录'))).toEqual({ status: 'unknown' });
    expect(readDailySignin(body('暂时不可用'))).toEqual({ status: 'unknown' });
  });

  it('状态面板和自动签到共用状态请求，查询本身不会领取奖励', async () => {
    vi.mocked(fetchBody).mockResolvedValue(unsigned());
    await Promise.all([loadDailySignin(), fetchDailySigninPage()]);
    expect(fetchBody).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fetchBody).mock.calls[0][0]).toBe(`${location.origin}/mission/daily`);
    expect(getDailySigninState()).toEqual({ status: 'unsigned' });
    expect(localStorage.getItem(SIGNIN_STORAGE_KEY)).toBeNull();
  });

  it('服务器确认已签到才记录日期，并通知订阅者；确认成功后不重复查询', async () => {
    const changed = vi.fn();
    const stop = subscribeDailySignin(changed);
    recordDailySignin(signed());
    expect(getDailySigninState()).toEqual({ status: 'signed', days: 367 });
    expect(localStorage.getItem(SIGNIN_STORAGE_KEY)).toBe('2026/12/11');
    await loadDailySignin();
    expect(fetchBody).not.toHaveBeenCalled();
    expect(changed).toHaveBeenCalled();
    stop();
  });

  it('旧查询晚于自动签到完成时，不会覆盖刚确认的成功状态', async () => {
    let resolve!: (value: HTMLElement) => void;
    vi.mocked(fetchBody).mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const loading = loadDailySignin();
    recordDailySignin(signed());
    resolve(unsigned());
    await loading;
    expect(getDailySigninState().status).toBe('signed');
  });

  it('失败和登录页不会误报成功，失败后可以重试', async () => {
    vi.mocked(fetchBody)
      .mockRejectedValueOnce(new Error('HTTP 503'))
      .mockResolvedValueOnce(body('请先登录'))
      .mockResolvedValueOnce(signed());
    await loadDailySignin();
    expect(getDailySigninState().status).toBe('unknown');
    expect(localStorage.getItem(SIGNIN_STORAGE_KEY)).toBeNull();
    await loadDailySignin(true);
    expect(getDailySigninState().status).toBe('unknown');
    await loadDailySignin(true);
    expect(getDailySigninState().status).toBe('signed');
  });

  it('旧版全局缓存不作为状态依据，切换账号后重新查询', async () => {
    localStorage.setItem(SIGNIN_STORAGE_KEY, signinDay());
    vi.mocked(fetchBody).mockResolvedValueOnce(signed()).mockResolvedValueOnce(unsigned());
    await loadDailySignin();
    session.user.username = 'another-account';
    await loadDailySignin();
    expect(fetchBody).toHaveBeenCalledTimes(2);
    expect(getDailySigninState().status).toBe('unsigned');
  });

  it('跨 UTC 日期后重新查询；前一天的迟到结果不会标记新一天已签到', async () => {
    recordDailySignin(signed());
    vi.setSystemTime(new Date('2026-12-12T00:00:01Z'));
    vi.mocked(fetchBody).mockResolvedValue(unsigned());
    await loadDailySignin();
    recordDailySignin(signed(), '2026/12/11');
    expect(getDailySigninState().status).toBe('unsigned');
    expect(fetchBody).toHaveBeenCalledTimes(1);
    expect(signinDay(new Date('2026-12-12T07:59:59+08:00'))).toBe('2026/12/11');
  });
});
