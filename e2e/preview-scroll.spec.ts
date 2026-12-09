import { expect, test } from '@playwright/test';

import { openSession } from './harness';

for (const themePreset of ['default', 'zyunt-paper']) {
  test(`首次滚动显示标题时，帖子、图片和弹窗宽度保持稳定：${themePreset}`, async ({ browser }) => {
    const session = await openSession(browser, { kind: 'full', config: { themePreset } });
    const { page } = session;
    try {
      await session.goto('/');
      expect(session.errors).toEqual([]);
      await page.locator('#app').waitFor({ state: 'attached' });
      await page.locator('a[href*="/t/1252074"]').first().click();
      const main = page.locator('.post-detail div[class*="_main_"]');
      await main.locator('[data-floor]').first().waitFor({ state: 'attached' });
      const path = page.getByRole('navigation', { name: '帖子路径' });
      const title = page.locator('.post-detail div[class*="_where_"] > span');
      await expect(path).toBeVisible();
      await expect(title).toBeHidden();
      const backdrop = page.locator('.post-detail > div[class*="_backdrop_"]');
      await expect(backdrop).toHaveCSS('backdrop-filter', 'blur(4px)');
      await expect(page.locator('.post-detail')).toHaveCSS('backdrop-filter', 'none');
      await expect(main).toHaveCSS('backdrop-filter', 'none');
      const before = await main.evaluate((el) => {
        const card = el.querySelector('.post-wrapper')!;
        const rect = card.getBoundingClientRect();
        (window as unknown as { savedPreviewNodes: Node[] }).savedPreviewNodes = [
          card,
          document.querySelector('.post-detail > div[class*="_backdrop_"]')!,
          ...el.querySelectorAll('img'),
        ];
        return { x: rect.x, width: rect.width, pageScroll: window.scrollY };
      });
      await main.hover();
      const background = { x: 16, y: 80, width: 150, height: 500 };
      const beforeBackground = await page.screenshot({ clip: background });
      await page.mouse.wheel(0, 320);
      await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(140);
      await expect(title).toBeVisible();
      await expect(path).toBeHidden();
      const after = await main.evaluate((el) => {
        const rect = el.querySelector('.post-wrapper')!.getBoundingClientRect();
        return {
          x: rect.x,
          width: rect.width,
          pageScroll: window.scrollY,
          allConnected: (
            window as unknown as { savedPreviewNodes: Node[] }
          ).savedPreviewNodes.every((node) => node.isConnected),
        };
      });
      expect(after).toEqual({ ...before, allConnected: true });
      expect(await page.screenshot({ clip: background })).toEqual(beforeBackground);
      await main.evaluate((el) => el.scrollTo({ top: 0 }));
      await expect(path).toBeVisible();
      await expect(title).toBeHidden();
      await page.keyboard.press('Escape');
      await expect(page.locator('.post-detail')).toBeHidden();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
      // 模糊层只拦截背景点击，仍保留点击遮罩关闭的行为。
      await page.locator('a[href*="/t/1252074"]').first().click();
      await backdrop.click({ position: { x: 20, y: 100 } });
      await expect(page.locator('.post-detail')).toBeHidden();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    } finally {
      await session.close();
    }
  });
}

test('关闭图片预览后，外层帖子继续锁定背景，最终关闭帖子才恢复滚动', async ({ browser }) => {
  const session = await openSession(browser, { kind: 'full' });
  const { page } = session;
  try {
    await session.goto('/');
    expect(session.errors).toEqual([]);
    await page.locator('#app').waitFor({ state: 'attached' });
    await page.locator('a[href*="/t/1252074"]').first().click();
    const main = page.locator('.post-detail div[class*="_main_"]');
    await main.locator('[data-floor]').first().waitFor({ state: 'attached' });
    await main.evaluate((el) => {
      const img = document.createElement('img');
      img.id = 'qa-image';
      img.alt = '用于验证图片预览的本地图片';
      img.width = 240;
      img.height = 150;
      img.src =
        'data:image/svg+xml,' +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#466687"/></svg>',
        );
      el.querySelector('.topic_content')!.prepend(img);
      el.scrollTo({ top: 0 });
    });
    await page.locator('#qa-image').click();
    await expect(page.locator('.shadow')).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    const scroll = await main.evaluate((el) => el.scrollTop);
    await page.mouse.wheel(0, 500);
    expect(await main.evaluate((el) => el.scrollTop)).toBe(scroll);
    await page.keyboard.press('Escape');
    await expect(page.locator('.shadow')).toHaveCount(0);
    await expect(main).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    // 入场动画未完成就关闭，也不能让滞后的定时器重新显示图片或释放外层锁。
    await page.locator('#qa-image').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.shadow')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await main.hover();
    await page.mouse.wheel(0, 400);
    await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(scroll);
    await page.keyboard.press('Escape');
    await expect(page.locator('.post-detail')).toBeHidden();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
  } finally {
    await session.close();
  }
});
