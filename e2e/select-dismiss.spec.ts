import { expect, test } from '@playwright/test';

import { fixture, openSession } from './harness';

test('帖子下拉框点击外部收起，兼容事件阻止冒泡、键盘和选项切换', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await s.goto('/');
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const post = s.page.locator('.post-detail');
    const trigger = post.getByRole('button', { name: '回复显示方式', exact: true });
    const option = post.getByRole('button', { name: '只看楼主', exact: true });
    await trigger.click();
    await expect(option).toBeVisible();
    // 真实正文有许多 stopPropagation，外部点击依然应关闭菜单。
    await post
      .locator('h1')
      .evaluate((el) => el.addEventListener('pointerdown', (e) => e.stopPropagation()));
    await post.locator('h1').click();
    await expect(option).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(post).toBeVisible();

    await trigger.click();
    await trigger.click();
    await expect(option).toBeHidden();
    await trigger.press('Enter');
    await expect(option).toBeVisible();
    await trigger.press('Tab');
    await expect(post.getByRole('button', { name: '楼中楼', exact: true })).toBeFocused();
    await s.page.keyboard.press('Escape');
    await expect(option).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(post).toBeVisible();

    await trigger.click();
    await option.click();
    await expect(trigger).toHaveText('只看楼主');
    await expect(option).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await post.getByRole('button', { name: 'V2原版', exact: true }).focus();
    await s.page.keyboard.press('Tab');
    await expect(option).toBeHidden();
    await expect(post).toBeVisible();

    await trigger.click();
    await post.getByRole('button', { name: '最新', exact: true }).click();
    await expect(option).toBeHidden();
    await trigger.click();
    await expect(trigger).toHaveText('只看楼主');
    await trigger.click();
    await expect(option).toBeVisible();
    await s.page.keyboard.press('Escape');
    await s.page.keyboard.press('Escape');
    await expect(post).toBeHidden();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('设置页共用下拉框支持点击外部、焦点移出和 Escape 收起', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await s.goto('/', fixture('home.html'));
    await s.page.locator('.v2next-setting').first().click();
    const setting = s.page.locator('[class*="setting-modal"]').first();
    await setting.getByText('回复', { exact: true }).click();
    const trigger = setting.getByRole('button', { name: '回复显示方式', exact: true });
    const option = setting.getByRole('button', { name: '只看楼主', exact: true });
    await trigger.click();
    await expect(option).toBeVisible();
    await setting.getByText('回复类型', { exact: true }).click();
    await expect(option).toBeHidden();
    await expect(setting).toBeVisible();
    await trigger.click();
    await setting.locator('input').first().focus();
    await expect(option).toBeHidden();
    await trigger.click();
    await s.page.keyboard.press('Escape');
    await expect(option).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(setting).toBeVisible();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
