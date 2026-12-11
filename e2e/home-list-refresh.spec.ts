import { expect, test } from '@playwright/test';

import { fixture, openSession } from './harness';

const refreshedHome = () =>
  fixture('home.html').replace(
    /(<span class="item_title"><a)[^>]*>[\s\S]*?(<\/a>)/,
    '$1 href="/t/1252074" class="topic-link">刚刚更新的帖子$2',
  );

test('刷新当前分类且不导航，加载期间保留列表并阻止重复请求，新帖子仍可打开详情', async ({
  browser,
}) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await s.goto('/');
    const button = s.page.getByRole('button', { name: '刷新帖子列表' });
    await expect(button).toBeVisible();
    const initialTitle = await s.page.locator('#v2n-home-topics .item_title').first().textContent();
    await s.page.evaluate(() => {
      Object.assign(window, {
        __refreshQA: {
          app: document.getElementById('app'),
          top: document.getElementById('Top'),
          rightbar: document.getElementById('Rightbar'),
          marker: 123,
        },
      });
    });
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    let requests = 0;
    await s.page.route('**/?tab=tech', async (route) => {
      requests++;
      await gate;
      await route.fulfill({ body: refreshedHome(), contentType: 'text/html' });
    });
    await button.click();
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await expect(button).toHaveText('');
    await expect(s.page.locator('#v2n-home-topics .item_title').first()).toHaveText(initialTitle!);
    await button.evaluate((el: HTMLButtonElement) => el.click());
    finish();
    await expect(button).toBeEnabled();
    expect(requests).toBe(1);
    await expect(s.page.locator('#v2n-home-topics .item_title').first()).toHaveText(
      '刚刚更新的帖子',
    );
    expect(
      await s.page.evaluate(() => {
        const state = (
          window as unknown as {
            __refreshQA: { app: Element; top: Element; rightbar: Element; marker: number };
          }
        ).__refreshQA;
        return (
          state?.marker === 123 &&
          state.app === document.getElementById('app') &&
          state.top === document.getElementById('Top') &&
          state.rightbar === document.getElementById('Rightbar')
        );
      }),
    ).toBe(true);
    expect(new URL(s.page.url()).pathname).toBe('/');
    await s.page.getByText('刚刚更新的帖子', { exact: true }).click();
    await expect(s.page.locator('[data-reply-entry]').first()).toBeVisible();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('失败保留原列表并可重试，空分类能够恢复数据', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await s.goto('/?tab=tech');
    const button = s.page.getByRole('button', { name: '刷新帖子列表' });
    const before = await s.page.locator('#v2n-home-topics').innerHTML();
    let body = '<html><body>登录已过期</body></html>';
    await s.page.route('**/?tab=tech', (route) =>
      route.fulfill({ body, contentType: 'text/html' }),
    );
    await button.click();
    await expect(s.page.getByRole('alert', { name: '帖子列表刷新失败，请重试' })).toBeVisible();
    await expect(button).toBeEnabled();
    expect(await s.page.locator('#v2n-home-topics').innerHTML()).toBe(before);
    body = await s.page.evaluate((html) => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll('#Main .item').forEach((el) => el.remove());
      return doc.documentElement.outerHTML;
    }, refreshedHome());
    await button.click();
    await expect(s.page.locator('#v2n-home-topics')).toHaveText('当前分类暂无主题');
    body = refreshedHome();
    await button.click();
    await expect(s.page.locator('#v2n-home-topics .item_title').first()).toHaveText(
      '刚刚更新的帖子',
    );
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
