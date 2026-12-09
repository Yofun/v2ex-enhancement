import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

test('独立帖子的导航紧邻阅读卡片，阅读工具吸顶、跳楼和参与讨论可用', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/t/1252074', asLoggedIn(fixture('topic_1252074.html')));
    const post = s.page.locator('.post-detail');
    const card = post.locator('.post-wrapper');
    const bar = s.page.getByRole('toolbar', { name: '帖子阅读工具' });
    await expect(card).toBeVisible();
    const geometry = await s.page.evaluate(() => {
      const left = document.querySelector('#Leftbar')!.getBoundingClientRect();
      const main = document.querySelector('#Main')!.getBoundingClientRect();
      const card = document.querySelector('.post-wrapper')!.getBoundingClientRect();
      return { gap: main.left - left.right, width: card.width, offset: card.left - main.left };
    });
    expect(geometry).toEqual({ gap: 18, width: 900, offset: 0 });
    await expect(s.page.getByRole('navigation', { name: '帖子路径' })).toBeVisible();
    await expect(s.page.locator('.v2n-sidebar-note')).toHaveCount(0);
    await expect(post.locator('[class*="_backdrop_"]')).toHaveCount(0);
    await expect(post.locator('[class*="_main_"]')).toHaveCSS('overflow-y', 'visible');
    await card.evaluate((el) => {
      (window as unknown as { standaloneCard: Element }).standaloneCard = el;
    });
    await s.page.evaluate(() => window.scrollTo(0, 700));
    await expect.poll(async () => (await bar.boundingBox())!.y).toBe(76);
    await expect(s.page.getByRole('navigation', { name: '帖子路径' })).toBeHidden();
    expect(
      await card.evaluate(
        (el) => el === (window as unknown as { standaloneCard: Element }).standaloneCard,
      ),
    ).toBe(true);
    await bar.getByRole('textbox', { name: '跳转楼层' }).fill('13');
    await bar.getByRole('button', { name: '跳到该楼层', exact: true }).click();
    const target = post.locator(
      '.comment-wrapper .c_13 > [data-reply-entry] > [data-reply-author]',
    );
    await expect
      .poll(async () => {
        const header = (await target.boundingBox())!;
        const toolbar = (await bar.boundingBox())!;
        return header.y >= toolbar.y + toolbar.height && header.y < s.page.viewportSize()!.height;
      })
      .toBe(true);
    await bar.getByRole('button', { name: '参与讨论', exact: true }).click();
    await expect(post.locator('textarea').last()).toBeFocused();
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('');
    await s.page.keyboard.press('Escape');
    await expect(post).toBeVisible();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('独立页自定义宽度和夜间模式保持一致，不受旧的 flex 行内样式干扰', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false, postWidth: '60rem' },
  });
  try {
    await s.goto(
      '/t/1252074',
      asLoggedIn(fixture('topic_1252074.html')).replace(
        '<html lang="zh-CN">',
        '<html lang="zh-CN" class="Night">',
      ),
    );
    const card = s.page.locator('.post-wrapper');
    const bar = s.page.getByRole('toolbar', { name: '帖子阅读工具' });
    await expect(card).toBeVisible();
    await expect(s.page.locator('#Wrapper > .content')).toHaveCSS('display', 'grid');
    expect((await card.boundingBox())!.width).toBe(600);
    expect((await bar.boundingBox())!.width).toBe(600);
    await expect(bar).toHaveCSS('background-color', 'rgb(23, 26, 33)');
    await expect(card.locator('.topic_content').first()).toHaveCSS('font-size', '15px');
    await expect(bar.getByRole('button', { name: '参与讨论', exact: true })).toHaveCSS(
      'color',
      'rgb(23, 33, 58)',
    );
    expect(
      await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('跳楼只强调目标回复，子回复保持原色，定位不会改变排版', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await s.goto('/t/1252074');
    const row = s.page.locator('.comment-wrapper .c_13');
    const entry = row.locator(':scope > [data-reply-entry]');
    const child = row.locator('[data-floor]').first().locator(':scope > [data-reply-entry]');
    await expect(child).toBeAttached();
    const before = (await entry.boundingBox())!;
    await s.page.getByRole('textbox', { name: '跳转楼层' }).fill('13');
    await s.page.getByRole('button', { name: '跳到该楼层', exact: true }).click();
    await expect
      .poll(() => entry.evaluate((el) => getComputedStyle(el, '::before').opacity))
      .toBe('1');
    await expect(s.page.getByRole('textbox', { name: '跳转楼层' })).toHaveValue('13');
    expect(await child.evaluate((el) => getComputedStyle(el, '::before').opacity)).toBe('0');
    const after = (await entry.boundingBox())!;
    expect({ width: after.width, height: after.height }).toEqual({
      width: before.width,
      height: before.height,
    });
    expect(after.height).toBeLessThan((await row.boundingBox())!.height);
    expect(await entry.locator('[data-floor]').count()).toBe(0);
    await expect
      .poll(() => entry.evaluate((el) => getComputedStyle(el, '::before').opacity))
      .toBe('0');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
