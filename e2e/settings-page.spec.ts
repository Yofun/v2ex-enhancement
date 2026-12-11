import { expect, test } from '@playwright/test';
import { JSDOM } from 'jsdom';

import { asLoggedIn, fixture, openSession } from './harness';

function settingsHtml(dark = false) {
  const dom = new JSDOM(asLoggedIn(fixture('home.html')));
  const doc = dom.window.document;
  doc.documentElement.dataset.siteTheme = dark ? 'dark' : 'light';
  doc.getElementById('Main')!.innerHTML = `<div class="sep20"></div><div class="box">
    <div class="cell page-content-header"><h2>设置</h2></div>
    <div class="cell"><a class="tab_current" href="/settings/profile">通用</a><a class="tab" href="/settings/social">个人资料</a><a class="tab" href="/settings/password">密码</a></div>
    <div class="inner"><form action="/settings" method="post"><table><tbody>
      <tr><td>用户名</td><td>tester</td></tr>
      <tr><td>电子邮件</td><td><code>demo@example.com</code></td></tr>
      <tr><td class="rt-picker-label">楼中楼显示方式</td><td><div id="reply_thread_style" class="rt-picker" role="radiogroup" aria-label="楼中楼显示方式">
        <label class="rt-pick"><input type="radio" name="reply_thread_style" value="off" checked><span class="rt-pick-art">平铺预览</span><span class="rt-pick-name">经典平铺</span></label>
        <label class="rt-pick"><input type="radio" name="reply_thread_style" value="c"><span class="rt-pick-art">嵌套预览</span><span class="rt-pick-name">楼中楼</span></label>
      </div></td></tr>
      <tr><td>正文英文字体</td><td><select id="fonts" name="font"><option>Georgia</option><option>Helvetica</option></select></td></tr>
      <tr><td>社区财富排行榜</td><td><select name="list_rich"><option value="0">不参与</option><option value="1">参与</option></select></td></tr>
      <tr><td></td><td><span class="gray">参与将公开个人资产状况。</span></td></tr>
      <tr><td>显示余额</td><td><div class="onoffswitch"><input type="checkbox" name="member_show_balance" id="member_show_balance" checked><label for="member_show_balance"><div class="frame"></div><div class="switch"></div></label></div></td></tr>
      <tr><td>自定义首页跳转</td><td><input type="text" class="sl" name="my_home" value="/recent"></td></tr>
      <tr><td>自定义 CSS</td><td><textarea class="ml" name="my_css">body { color: inherit; }</textarea></td></tr>
      <tr><td>时区</td><td><select name="timezone"><option>Asia/Shanghai</option><option>UTC</option></select></td></tr>
      <tr><td></td><td><input type="hidden" name="once" value="test-once"><input type="hidden" name="show_ads" value="1"><input type="submit" class="super normal button" value="保存设置"></td></tr>
    </tbody></table></form></div></div>`;
  return dom.serialize();
}

for (const preset of ['default', 'zyunt-paper', 'github-classic', 'nord']) {
  for (const dark of [false, true]) {
    test(`原生设置页适配 ${preset} ${dark ? '深色' : '浅色'}，分组和表单不溢出`, async ({
      browser,
    }) => {
      const s = await openSession(browser, {
        kind: 'full',
        siteStyles: true,
        configUser: 'tester',
        config: { autoSignin: false, themePreset: preset },
      });
      try {
        await s.goto('/settings', settingsHtml(dark));
        if (preset !== 'default')
          await expect(s.page.locator('html')).toHaveAttribute(
            'data-v2n-theme',
            preset === 'github-classic' ? 'github' : preset,
          );
        await expect(s.page.locator('html')).toHaveClass(/v2n-settings-page/);
        await expect(s.page.getByRole('navigation', { name: '站点设置分类' })).toBeVisible();
        await expect(s.page.getByRole('link', { name: '通用', exact: true })).toHaveAttribute(
          'aria-current',
          'page',
        );
        await expect(s.page.locator('.v2n-settings-section')).toHaveCount(5);
        const save = s.page.getByRole('button', { name: '保存设置', exact: true });
        const colors = await save.evaluate((el) => {
          const css = getComputedStyle(el);
          return { background: css.backgroundColor, text: css.color, border: css.borderTopColor };
        });
        expect(colors.background).toBe(colors.border);
        expect(colors.text).not.toBe(colors.background);
        const input = s.page.getByRole('textbox', { name: '自定义首页跳转', exact: true });
        await expect(input).toHaveValue('/recent');
        await expect(s.page.locator('textarea[name="my_css"]')).toHaveCSS(
          'font-family',
          /monospace/,
        );
        await s.page.setViewportSize({ width: 1040, height: 900 });
        expect(
          await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBe(true);
        expect(
          await input.evaluate(
            (el) =>
              el.getBoundingClientRect().right <=
              document.getElementById('Main')!.getBoundingClientRect().right,
          ),
        ).toBe(true);
        await s.page.screenshot({
          path: `output/playwright/settings-${preset}-${dark ? 'dark' : 'light'}.png`,
        });
        expect(s.errors).toEqual([]);
      } finally {
        await s.close();
      }
    });
  }
}

test('设置仍以原生 POST 保存，键盘开关、单选和隐藏校验字段保持有效', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/settings', settingsHtml());
    const balance = s.page.getByRole('checkbox', { name: '显示余额', exact: true });
    await balance.focus();
    await balance.press('Space');
    await expect(balance).not.toBeChecked();
    await s.page.locator('label.rt-pick').last().click();
    await expect(s.page.getByRole('radio', { name: /楼中楼/ })).toBeChecked();
    await s.page.getByRole('textbox', { name: '自定义首页跳转', exact: true }).fill('/?tab=tech');
    const nativeInput = await s.page.locator('[name="my_home"]').elementHandle();
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const toggle = s.page
      .getByText('紧凑布局', { exact: true })
      .locator('..')
      .locator('[class*="_switch_"]');
    await toggle.click();
    await expect(s.page.locator('.v2n-settings-section')).toHaveCount(0);
    await toggle.click();
    await expect(s.page.locator('.v2n-settings-section')).toHaveCount(5);
    expect(
      await s.page
        .locator('[name="my_home"]')
        .evaluate((el, original) => el === original, nativeInput),
    ).toBe(true);
    await expect(s.page.locator('[name="my_home"]')).toHaveValue('/?tab=tech');
    await s.page.locator('[class*="_setting-modal_"] [class*="_modal-header_"] svg').click();
    const request = s.page.waitForRequest(
      (r) => r.method() === 'POST' && new URL(r.url()).pathname === '/settings',
    );
    await s.page.getByRole('button', { name: '保存设置', exact: true }).click();
    const data = new URLSearchParams((await request).postData()!);
    expect(data.get('once')).toBe('test-once');
    expect(data.get('reply_thread_style')).toBe('c');
    expect(data.get('my_home')).toBe('/?tab=tech');
    expect(data.has('member_show_balance')).toBe(false);
    expect(data.get('my_css')).toBe('body { color: inherit; }');
  } finally {
    await s.close();
  }
});
