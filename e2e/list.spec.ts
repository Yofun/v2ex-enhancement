import { expect, test } from '@playwright/test';

import { fixture, openSession } from './harness';

const pages = [
  { name: '首页', path: '/' },
  { name: '节点页', path: '/go/programmer' },
  { name: '用户页', path: '/member/Livid' },
  { name: '最新主题', path: '/recent' },
];

for (const page of pages) {
  for (const viewType of ['table', 'simple']) {
    test(`${page.name} ${viewType} 列表不再提供内联预览，也不请求正文`, async ({ browser }) => {
      const s = await openSession(browser, {
        kind: 'full',
        siteStyles: true,
        config: { viewType },
      });
      try {
        await s.goto(page.path);
        const item = s.page.locator('#Main .post-item:has(.item_title)').first();
        await expect(item.locator('.item_title a')).toBeVisible();
        await item.hover();
        await expect(s.page.locator('#Main .toggle, #Main .post-content')).toHaveCount(0);
        await expect(s.page.locator('#Main .post-item.preview')).toHaveCount(0);
        expect(s.requests.filter((q) => q.url.includes('/api/topics/show.json'))).toEqual([]);
        expect(s.errors).toEqual([]);
      } finally {
        await s.close();
      }
    });
  }
}

test('移除内联预览后，标题仍打开详情弹框，关闭后返回原列表', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    await s.goto('/', fixture('home.html').replaceAll('/t/1252173', '/t/1252074'));
    const title = s.page.locator('#Main .item_title a').first();
    await title.click();
    await expect(s.page.locator('.post-wrapper .topic_content')).toBeVisible();
    await expect(s.page.locator('.comment-wrapper .reply_content').first()).toBeVisible();
    await s.page.keyboard.press('Escape');
    await expect(s.page.locator('.post-detail')).toBeHidden();
    await expect(title).toBeVisible();
    await expect(s.page.locator('#Main .toggle, #Main .post-content')).toHaveCount(0);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
