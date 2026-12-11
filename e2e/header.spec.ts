import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

for (const preset of ['default', 'zyunt-paper', 'github-classic', 'nord']) {
  for (const dark of [false, true]) {
    test(`顶栏和账号菜单适配主题：${preset} ${dark ? '深色' : '浅色'}`, async ({ browser }) => {
      const s = await openSession(browser, {
        kind: 'full',
        siteStyles: true,
        configUser: 'tester',
        config: { autoSignin: false, themePreset: preset },
      });
      try {
        let html = asLoggedIn(fixture('home.html'));
        if (dark) html = html.replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">');
        await s.goto('/', html);
        if (preset !== 'default')
          await expect(s.page.locator('html')).toHaveAttribute(
            'data-v2n-theme',
            preset === 'github-classic' ? 'github' : preset,
          );
        await s.page.getByRole('button', { name: 'tester 的账号菜单' }).click();
        await expect(s.page.getByRole('navigation', { name: '账号导航' })).toBeVisible();
        await expect(s.page.locator('#Top .v2n-account-avatar')).toHaveCSS('border-radius', '5px');
        const colors = await s.page.locator('.v2n-account-menu').evaluate((el) => {
          const css = getComputedStyle(el);
          return {
            background: css.backgroundColor,
            text: getComputedStyle(el.querySelector('a')!).color,
            overflow: el.scrollWidth > el.clientWidth,
          };
        });
        expect(colors.background).not.toBe(colors.text);
        expect(colors.overflow).toBe(false);
        await s.page.screenshot({
          path: `output/playwright/header-${preset}-${dark ? 'dark' : 'light'}.png`,
          clip: { x: 0, y: 0, width: 1280, height: 320 },
        });
        expect(s.errors).toEqual([]);
      } finally {
        await s.close();
      }
    });
  }
}

test('顶栏在桌面宽度下不重叠，账号链接与原生退出处理保持有效', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.page.addInitScript(() => {
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          const logout = document.querySelector<HTMLAnchorElement>('.tools a[href^="/signout"]');
          Object.assign(window, { __originalLogout: logout, __logoutCalls: 0 });
          logout?.addEventListener('click', (event) => {
            event.preventDefault();
            const state = window as unknown as { __logoutCalls: number };
            state.__logoutCalls++;
          });
        },
        { capture: true },
      );
    });
    await s.goto('/', asLoggedIn(fixture('home.html')));
    const trigger = s.page.getByRole('button', { name: 'tester 的账号菜单' });
    const menu = s.page.getByRole('navigation', { name: '账号导航' });
    await expect(trigger).toBeVisible();
    await expect(menu).toBeHidden();
    await expect(
      s.page.locator('.tools > a.top:not(.v2next-setting)[href^="/signout"]'),
    ).toHaveCount(0);
    for (const width of [1040, 1280, 1600]) {
      await s.page.setViewportSize({ width, height: 900 });
      const geometry = await s.page.locator('#Top').evaluate((top) => {
        const rect = (selector: string) => top.querySelector(selector)!.getBoundingClientRect();
        const logo = rect('#Logo');
        const nav = rect('.v2n-top-nav');
        const search = rect('#search');
        const tools = rect('.tools');
        const centers = [logo, nav, search, tools].map((r) => r.top + r.height / 2);
        return {
          ordered: logo.right <= nav.left && nav.right <= search.left && search.right <= tools.left,
          centered: Math.max(...centers) - Math.min(...centers) < 1,
          overflow: top.scrollWidth > top.clientWidth,
        };
      });
      expect(geometry).toEqual({ ordered: true, centered: true, overflow: false });
    }
    await trigger.click();
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: '记事本', exact: true })).toHaveAttribute(
      'href',
      '/notes',
    );
    const logout = menu.getByRole('link', { name: '登出', exact: true });
    await expect(logout).toHaveAttribute('href', '/signout?once=12345');
    expect(
      await logout.evaluate(
        (el) => el === (window as unknown as { __originalLogout: Element }).__originalLogout,
      ),
    ).toBe(true);
    await logout.click();
    expect(
      await s.page.evaluate(() => (window as unknown as { __logoutCalls: number }).__logoutCalls),
    ).toBe(1);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('账号菜单支持外部点击、焦点移出和 Escape 关闭，斜杠快捷键聚焦原站搜索', async ({
  browser,
}) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    const trigger = s.page.getByRole('button', { name: 'tester 的账号菜单' });
    const menu = s.page.getByRole('navigation', { name: '账号导航' });
    const search = s.page.getByRole('textbox', { name: '搜索 V2EX' });
    await trigger.click();
    await expect(menu).toBeVisible();
    await search.click();
    await expect(menu).toBeHidden();
    await trigger.focus();
    await trigger.press('ArrowDown');
    await expect(menu.getByRole('link').first()).toBeFocused();
    await s.page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await search.focus();
    await expect(menu).toBeHidden();
    await trigger.focus();
    await s.page.keyboard.press('/');
    await expect(search).toBeFocused();
    await search.fill('V2EX');
    await s.page.keyboard.press('/');
    await expect(search).toHaveValue('V2EX/');
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    await expect(s.page.getByText('紧凑布局', { exact: true })).toBeVisible();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('关闭紧凑布局恢复原站账号链接，重新启用后菜单不重复', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const toggle = s.page
      .getByText('紧凑布局', { exact: true })
      .locator('..')
      .locator('[class*="_switch_"]');
    await toggle.click();
    await expect(s.page.locator('.v2n-header-account')).toHaveCount(0);
    await expect(s.page.locator('.tools > a[href="/signout?once=12345"]')).toHaveCount(1);
    await expect(s.page.locator('.tools .v2n-header-setting')).toHaveCount(0);
    await toggle.click();
    await expect(s.page.locator('.v2n-header-account')).toHaveCount(1);
    await expect(s.page.locator('.v2n-account-menu a[href="/signout?once=12345"]')).toHaveCount(1);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
