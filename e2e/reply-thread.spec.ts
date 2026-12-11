import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');

for (const viewType of ['table', 'simple'] as const) {
  test(`回复树只折叠子回复、保留后代状态，跳楼自动展开祖先：${viewType}`, async ({ browser }) => {
    const s = await openSession(browser, {
      kind: 'full',
      siteStyles: true,
      configUser: 'tester',
      config: { autoSignin: false, viewType },
    });
    try {
      await s.goto('/', asLoggedIn(fixture('home.html')));
      await s.page.locator('a[href*="/t/1252074"]').first().click();
      await expect(s.page.locator('.comment-wrapper [data-floor]').first()).toBeAttached();
      const branch = await s.page.evaluate(() => {
        for (const root of document.querySelectorAll<HTMLElement>(
          '.comment-wrapper > div > [data-floor]',
        )) {
          const children = root.querySelector(':scope > [id]');
          for (const child of children?.querySelectorAll<HTMLElement>(':scope > [data-floor]') ??
            []) {
            const grand = child.querySelector<HTMLElement>(':scope > [id] > [data-floor]');
            if (grand)
              return {
                root: root.dataset.floor!,
                child: child.dataset.floor!,
                grand: grand.dataset.floor!,
                count: children!.querySelectorAll('[data-floor]').length,
              };
          }
        }
        return null;
      });
      expect(branch).not.toBeNull();
      const root = s.page.locator(`.comment-wrapper .c_${branch!.root}`);
      const child = root.locator(`.c_${branch!.child}`);
      const grand = child.locator(`.c_${branch!.grand}`);
      const rootFold = root.locator(':scope > [data-reply-entry] [data-reply-fold]');
      const childFold = child.locator(':scope > [data-reply-entry] [data-reply-fold]');
      await expect(root.locator(':scope > button')).toHaveCount(0);
      await expect(rootFold).toHaveCSS('border-width', '0px');
      await rootFold.scrollIntoViewIfNeeded();
      const headBeforeHover = await rootFold.boundingBox();
      await rootFold.hover();
      await expect(rootFold).toHaveCSS('background-color', 'rgb(237, 242, 255)');
      expect(await rootFold.boundingBox()).toEqual(headBeforeHover);
      const rootBody = root.locator(
        ':scope > [data-reply-entry] > [data-reply-body] > .reply_content',
      );
      const childBody = child.locator(
        ':scope > [data-reply-entry] > [data-reply-body] > .reply_content',
      );
      await childFold.click();
      await expect(grand).toBeHidden();
      await expect(childBody).toBeVisible();
      await rootFold.click();
      await expect(child).toBeHidden();
      await expect(rootBody).toBeVisible();
      const summary = rootFold;
      await expect(summary).toHaveText(`展开 ${branch!.count}`);
      await s.page.screenshot({ path: `${screenshots}/reply-thread-collapsed-${viewType}.png` });
      await summary.click();
      await expect(child).toBeVisible();
      await expect(grand).toBeHidden();
      await childFold.click();
      await expect(grand).toBeVisible();
      await expect(
        child.getByRole('button', { name: /跳转到 .+ 的第 .+ 楼回复/ }).first(),
      ).toBeVisible();
      if (viewType === 'table') {
        await expect(
          root.locator(':scope > [data-reply-entry] > [data-reply-author] .avatar img'),
        ).toHaveCSS('width', '28px');
        await expect(
          child.locator(':scope > [data-reply-entry] > [data-reply-author] .avatar img'),
        ).toHaveCSS('width', '24px');
      }
      const grandBody = grand.locator(':scope > [data-reply-entry] > [data-reply-body]');
      await s.page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
      await grandBody.hover();
      await expect(grandBody.locator('[class*="_actions_"]')).toHaveCSS('opacity', '1');
      for (const ancestor of [root, child])
        await expect(
          ancestor.locator(':scope > [data-reply-entry] [class*="_actions_"]'),
        ).toHaveCSS('opacity', '0');
      await grandBody.getByRole('button', { name: '回复', exact: true }).click();
      const draft = grandBody.getByRole('textbox', { name: '回复内容', exact: true });
      await draft.fill('折叠后保留这份草稿');
      const childRail = child.locator(':scope > [id] > button[aria-controls]');
      await childRail.focus();
      await childRail.press('Enter');
      await expect(grand).toBeHidden();
      await expect(childFold).toBeFocused();
      await expect(childBody).toBeVisible();
      await childFold.click();
      await expect(draft).toHaveValue('折叠后保留这份草稿');
      await grandBody.getByText('关闭', { exact: true }).click();
      await childRail.click();
      await rootFold.click();
      await s.page.getByRole('textbox', { name: '跳转楼层' }).fill(branch!.grand);
      await s.page.getByRole('button', { name: '跳到该楼层', exact: true }).click();
      await expect(grand).toBeVisible();
      await expect(rootFold).toHaveAttribute('aria-expanded', 'true');
      await expect(childFold).toHaveAttribute('aria-expanded', 'true');
      expect(s.requests.some((r) => r.method === 'POST' && r.url.endsWith('/t/1252074'))).toBe(
        false,
      );
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}

test('正文下方感谢与回复可用，更多菜单支持外部点击、Esc 和隐藏确认', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const firstFloor = await s.page
      .locator('.comment-wrapper [data-floor]')
      .first()
      .getAttribute('data-floor');
    const row = s.page.locator(`.comment-wrapper [data-floor="${firstFloor}"]`);
    const ownBody = row.locator(':scope > [data-reply-entry] > [data-reply-body]');
    const reply = ownBody.getByRole('button', { name: '回复', exact: true });
    const thanks = ownBody.getByRole('button', { name: /感谢这条回复，\d+ 次/ });
    await ownBody.hover();
    await expect(thanks).toBeVisible();
    await reply.click();
    await expect(ownBody.locator('textarea')).toBeVisible();
    await ownBody.getByText('关闭', { exact: true }).click();
    await ownBody.hover();
    await thanks.click();
    await expect(s.page.getByText(/确认花费 10 个铜币/)).toBeVisible();
    await s.page.getByText('取消', { exact: true }).click();
    const more = ownBody.getByRole('button', { name: '更多回复操作', exact: true });
    await ownBody.hover();
    await more.click();
    await expect(ownBody.getByRole('button', { name: '隐藏', exact: true })).toBeVisible();
    await row.locator('strong a').first().focus();
    await expect(ownBody.getByRole('button', { name: '隐藏', exact: true })).toBeHidden();
    await more.click();
    await s.page.keyboard.press('Escape');
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(s.page.locator('.post-detail')).toBeVisible();
    await more.click();
    await ownBody.getByRole('button', { name: '隐藏', exact: true }).click();
    await expect(s.page.getByText('确认隐藏这条回复?', { exact: true })).toBeVisible();
    await s.page.getByText('取消', { exact: true }).click();
    expect(s.requests.some((r) => r.url.includes('/ignore/reply/'))).toBe(false);
    // 确认按钮位于菜单外；菜单收起后确认回调仍然需要有效。
    await ownBody.hover();
    await more.click();
    await ownBody.getByRole('button', { name: '隐藏', exact: true }).click();
    await s.page.getByText('确认', { exact: true }).click();
    await expect(row).toBeHidden();
    expect(s.requests.some((r) => r.url.includes('/ignore/reply/'))).toBe(true);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('高赞回复共用回复树布局，夜间保持清晰文字且不会横向溢出', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false, showTopReply: true, topReplyLoveMinCount: 0, topReplyCount: 1 },
  });
  try {
    await s.goto(
      '/',
      asLoggedIn(fixture('home.html')).replace(
        '<html lang="zh-CN">',
        '<html lang="zh-CN" class="Night">',
      ),
    );
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const heading = s.page.getByText('高赞回复', { exact: true });
    const card = heading.locator('..').locator('..');
    const row = card.locator('[data-floor]').first();
    await expect(row).toBeVisible();
    await s.page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await s.page.mouse.move(0, 0);
    const entry = row.locator(':scope > [data-reply-entry]');
    await expect(entry.locator('[data-reply-rating]')).toHaveCSS('opacity', '1');
    await expect(entry.locator('[data-reply-rating]')).toContainText(/\d+/);
    await expect(entry.locator('[class*="_actions_"]')).toHaveCSS('opacity', '0');
    await row.screenshot({ path: `${screenshots}/reply-thanks-default.png` });
    await expect(row.locator('strong a').first()).toHaveCSS('color', 'rgb(243, 244, 246)');
    const more = row
      .locator(':scope > [data-reply-entry] > [data-reply-body]')
      .getByRole('button', { name: '更多回复操作', exact: true });
    await row.locator(':scope > [data-reply-entry] > [data-reply-body]').hover();
    await more.click();
    await expect(
      row.getByRole('button', { name: '跳转到原楼层', exact: true }).first(),
    ).toBeVisible();
    const geometry = await row.evaluate((el) => {
      const author = el.querySelector('[class*="_author_"]')!.getBoundingClientRect();
      const body = el.querySelector('.reply_content')!.getBoundingClientRect();
      return {
        aligned: Math.abs(author.left - body.left) <= 1,
        overflow: el.scrollWidth > el.clientWidth,
      };
    });
    expect(geometry).toEqual({ aligned: true, overflow: false });
    await s.page.screenshot({ path: `${screenshots}/reply-thread-night.png` });
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
