import { session } from '@/core/session';
import { PageType } from '@/core/types';
import { fetchBody } from '@/utils/dom';
import { createLogger } from '@/utils/logger';

import {
  fetchDailySigninPage,
  recordDailySignin,
  SIGNIN_STORAGE_KEY,
  signinDay,
} from './daily-signin';

const log = createLogger('signin');

async function redeem(qiandao: HTMLAnchorElement | null, timeNow: string): Promise<void> {
  const once = /once=(\d+)/.exec(
    document.querySelector('div#Top .tools, #menu-body')?.innerHTML ?? '',
  );
  if (!once) {
    log.warn('页面上没有找到 once，无法签到');
    return;
  }
  const body = await fetchBody(`${location.origin}/mission/daily/redeem?${once[0]}`);
  if (recordDailySignin(body, timeNow).status === 'signed') {
    const days = body.querySelector('#Main')?.textContent?.match(/已连续登录 (\d+?) 天/)?.[0] ?? '';
    log.info('自动签到完成', days);
    if (qiandao) {
      qiandao.textContent = `自动签到完成！${days}`;
      qiandao.href = 'javascript:void(0);';
    }
  } else {
    log.warn('自动签到失败！请关闭其他插件或脚本。如果连续几天都签到失败，请联系作者解决！');
    if (qiandao) qiandao.textContent = '自动签到失败！请尝试手动签到！';
  }
}

async function checkStatus(timeNow: string): Promise<void> {
  const body = await fetchDailySigninPage();
  const status = recordDailySignin(body, timeNow);
  if (status.status === 'unsigned') {
    await redeem(null, timeNow);
  } else if (status.status === 'signed') {
    log.info('今天已经签过到了');
  }
}

/** 自动签到：首页读取页面上的签到入口，其它页面按本地记录的日期判断 */
export function qianDao(): void {
  const timeNow = signinDay();
  if (session.pageType === PageType.Home) {
    const qiandao = document.querySelector<HTMLAnchorElement>(
      '.box .inner a[href="/mission/daily"]',
    );
    if (qiandao) {
      redeem(qiandao, timeNow).catch((e) => log.error('自动签到出错', e));
    } else {
      const gift = document.getElementById('gift_v2excellent');
      if (gift) {
        redeem(null, timeNow).catch((e) => log.error('自动签到出错', e));
      }
    }
  } else {
    const timeOld = localStorage.getItem(SIGNIN_STORAGE_KEY);
    if (timeOld == timeNow) {
      log.debug('本地记录显示今天已签到，跳过');
    } else {
      checkStatus(timeNow).catch((e) => log.error('获取签到状态出错', e));
    }
  }
}
