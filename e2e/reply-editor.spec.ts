import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');

test('楼层回复编辑器紧凑，正文独立编辑，表情与提交仍携带回复对象', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const row = s.page.locator('.comment-wrapper [data-floor]').first();
    const floor = await row.getAttribute('data-floor');
    const username = await row.locator('strong a').first().textContent();
    const body = row.locator(':scope > [data-reply-entry] > [data-reply-body]');
    await body.hover();
    await body.getByRole('button', { name: '回复', exact: true }).click();
    const input = body.getByRole('textbox', { name: '回复内容', exact: true });
    const editor = input.locator('..');
    const send = editor.getByRole('button', { name: '发送回复', exact: true });
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
    await expect(editor).toContainText(`@${username}`);
    await expect(editor).toContainText(`#${floor}`);
    expect((await editor.boundingBox())!.height).toBeLessThanOrEqual(160);
    await expect(send).toBeDisabled();
    await input.fill('   ');
    await expect(send).toBeDisabled();
    await input.fill(Array(40).fill('较长的回复内容').join('\n'));
    expect((await input.boundingBox())!.height).toBeLessThanOrEqual(240);
    expect(await input.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await input.evaluate((element) => {
      const el = element as HTMLTextAreaElement;
      el.scrollTop = el.scrollHeight;
      el.setSelectionRange(el.value.length, el.value.length);
    });
    await input.pressSequentially('继续输入');
    expect(await input.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await input.fill('');
    expect((await input.boundingBox())!.height).toBeLessThanOrEqual(80);
    await editor.getByRole('button', { name: '插入表情' }).click();
    const emoji = s.page.getByRole('tabpanel').getByRole('button').first();
    const emoticon = await emoji.getAttribute('aria-label');
    await emoji.click();
    await expect(input).toHaveValue(emoticon!);
    await input.fill('这是新的回复正文');
    await expect(send).toBeEnabled();
    await s.page.screenshot({ path: `${screenshots}/reply-editor-compact.png` });
    await send.click();
    await expect(input).toBeHidden();
    const toast = s.page.locator('[data-message="回复成功"]');
    await expect(toast.getByText('操作成功')).toHaveCSS('text-align', 'left');
    await expect(toast.getByText('回复成功')).toHaveCSS('text-align', 'left');
    const offset = () =>
      toast.evaluate((el) => {
        const { top, right } = el.getBoundingClientRect();
        return [top, document.documentElement.clientWidth - right];
      });
    await expect.poll(offset).toEqual([16, 16]);
    await s.page.locator('.comment-wrapper [data-floor]').last().scrollIntoViewIfNeeded();
    expect(await offset()).toEqual([16, 16]);
    await s.page.screenshot({ path: `${screenshots}/reply-toast.png` });
    const request = s.requests.find((r) => r.method === 'POST' && r.url.endsWith('/t/1252074'));
    expect(new URLSearchParams(request!.body!).get('content')).toBe(
      `@${username} #${floor} 这是新的回复正文`,
    );
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('主回复框保持独立正文，支持快捷发送后清空', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/t/1252074', asLoggedIn(fixture('topic_1252074.html')));
    const input = s.page.locator('.post-detail textarea').last();
    const editor = input.locator('..');
    await input.fill('测试主回复正文');
    await input.press('Control+Enter');
    await expect(input).toHaveValue('');
    const request = s.requests.find((r) => r.method === 'POST' && r.url.endsWith('/t/1252074'));
    expect(new URLSearchParams(request!.body!).get('content')).toBe('测试主回复正文');
    await expect(editor.getByRole('button', { name: '发送回复', exact: true })).toBeDisabled();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
