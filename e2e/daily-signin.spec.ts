import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const claimed =
  '<html><body><div id="Main"><i class="fa fa-ok-sign"></i>每日登录奖励已领取 已连续登录 7 天</div></body></html>';
const available =
  '<html><body><div id="Main"><input type="button" value="领取 X 铜币"></div></body></html>';
const accountHome = () =>
  asLoggedIn(fixture('home.html')).replace(
    '<div id="Rightbar"><div class="box">',
    '<div id="Rightbar"><div class="box"><div class="cell"><a href="/balance">账户余额</a></div>',
  );

for (const status of ['signed', 'unsigned', 'unknown'] as const) {
  test(`自动签到关闭时显示真实状态且不领取奖励：${status}`, async ({ browser }) => {
    const s = await openSession(browser, {
      kind: 'full',
      siteStyles: true,
      configUser: 'tester',
      config: { autoSignin: false },
      overrides: {
        '/mission/daily': () => ({
          body:
            status === 'signed'
              ? claimed
              : status === 'unsigned'
                ? available
                : '<html><body>请先登录</body></html>',
        }),
      },
    });
    try {
      await s.goto('/', accountHome());
      const row = s.page.locator('[data-daily-signin]');
      await expect(row).toHaveAttribute('data-daily-signin', status);
      await expect(row).toContainText(
        status === 'signed' ? '今日已签到7 天' : status === 'unsigned' ? '今日未签到' : '查看状态',
      );
      expect(
        s.requests.filter((request) => request.url.includes('/mission/daily/redeem')),
      ).toHaveLength(0);
      const link = row.getByRole('link');
      await expect(link).toHaveAttribute('href', '/mission/daily');
      await expect(link).toHaveAttribute('target', '_blank');
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}

test('自动签到完成后更新卡片，不重复查询；从手动签到页返回后重新确认状态', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: true },
    overrides: {
      '/mission/daily': () => ({ body: available }),
      '/mission/daily/redeem': () => ({ body: claimed }),
    },
  });
  try {
    await s.goto('/recent', accountHome());
    const row = s.page.locator('[data-daily-signin]');
    await expect(row).toHaveAttribute('data-daily-signin', 'signed');
    expect(
      s.requests.filter((request) => new URL(request.url).pathname === '/mission/daily'),
    ).toHaveLength(1);
    expect(
      s.requests.filter((request) => request.url.includes('/mission/daily/redeem')),
    ).toHaveLength(1);
    await s.page.route('**/mission/daily', (route) =>
      route.fulfill({ body: available, contentType: 'text/html' }),
    );
    await s.page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(row).toHaveAttribute('data-daily-signin', 'unsigned');
    await s.page.route('**/mission/daily', (route) =>
      route.fulfill({ body: claimed, contentType: 'text/html' }),
    );
    await s.page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(row).toHaveAttribute('data-daily-signin', 'signed');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
