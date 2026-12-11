import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');

for (const viewType of ['table', 'simple'] as const) {
  test(`详情弹框统一内容边距，回复正文与作者名齐平、操作栏位于正文下方：${viewType}`, async ({
    browser,
  }) => {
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
      const layout = await s.page.evaluate(() => {
        const root = document.querySelector('.post-detail')!;
        const title = root.querySelector('h1')!.getBoundingClientRect();
        const vote = root.querySelector('a[aria-label="赞同主题"]')!.getBoundingClientRect();
        const editor = root.querySelector('textarea')!.parentElement!.getBoundingClientRect();
        const headings = [...root.querySelectorAll<HTMLElement>('[class*="_myCell_"]')].map(
          (el) => el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft),
        );
        const comments = [...root.querySelectorAll<HTMLElement>('[data-floor]')].flatMap(
          (comment) => {
            const name = comment.querySelector('strong a');
            const body = [...comment.querySelectorAll('.reply_content')].find(
              (el) => el.closest('[data-floor]') === comment,
            );
            if (!name || !body || !body.getBoundingClientRect().height) return [];
            const author = comment
              .querySelector('[class*="_authorLeft_"]')!
              .getBoundingClientRect();
            const entry = comment.querySelector('[data-reply-entry]')!.getBoundingClientRect();
            const actions = comment.querySelector('[class*="_actions_"]')!.getBoundingClientRect();
            return [
              {
                offset: Math.abs(author.left - body.getBoundingClientRect().left),
                overlap: body.getBoundingClientRect().bottom > actions.top,
                root: comment.parentElement?.className.includes('_comments_'),
                left: entry.left,
              },
            ];
          },
        );
        return {
          left: title.left,
          right: title.right,
          vote: vote.left,
          editorLeft: editor.left,
          editorRight: editor.right,
          headings,
          comments,
        };
      });
      expect(layout.vote).toBeCloseTo(layout.left, 0);
      expect(layout.editorLeft).toBeCloseTo(layout.left, 0);
      expect(layout.editorRight).toBeCloseTo(layout.right, 0);
      layout.headings.forEach((left) => expect(left).toBeCloseTo(layout.left, 0));
      expect(layout.comments.length).toBeGreaterThan(10);
      layout.comments.forEach((comment) => {
        expect(comment.offset).toBeLessThanOrEqual(1);
        expect(comment.overlap).toBe(false);
        if (comment.root) expect(comment.left).toBeCloseTo(layout.left, 0);
      });
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}

test('详情操作栏紧凑，附言内嵌，hover 只强调按钮并保留内容边距', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false, openTag: true },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const root = s.page.locator('.post-detail');
    const toolbar = root.locator('.post-wrapper > div[class*="_toolbar_"]');
    await expect(toolbar).toBeVisible();
    const height = (await toolbar.boundingBox())!.height;
    expect(height).toBeGreaterThanOrEqual(48);
    expect(height).toBeLessThanOrEqual(52);
    const title = (await root.locator('h1').boundingBox())!;
    const appendix = root.locator('.post-wrapper .subtle').first();
    await expect(appendix).toBeAttached();
    expect((await appendix.boundingBox())!.x).toBeCloseTo(title.x, 0);
    await expect(appendix).toHaveCSS('background-color', 'rgb(245, 247, 251)');
    await expect(appendix).toHaveCSS('border-left-width', '1px');
    const row = root.locator('.comment-wrapper [data-floor]').first();
    const author = row.locator(':scope > [data-reply-entry] > [data-reply-author]');
    await author.scrollIntoViewIfNeeded();
    const before = await row.boundingBox();
    const entry = row.locator(':scope > [data-reply-entry]');
    const actions = entry.locator('[class*="_actions_"]');
    const addTag = author.getByRole('button', { name: '添加标签', exact: true });
    await s.page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await s.page.mouse.move(0, 0);
    await expect(actions).toHaveCSS('opacity', '0');
    await expect(addTag).toHaveCSS('opacity', '0');
    await entry.locator('[data-reply-body] > .reply_content').hover();
    await expect(actions).toHaveCSS('opacity', '1');
    await expect(addTag).toHaveCSS('opacity', '1');
    await expect(row).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const padding = await row.evaluate((el) => ({
      x: parseFloat(getComputedStyle(el).paddingLeft),
      y: parseFloat(getComputedStyle(el).paddingTop),
    }));
    expect(padding.x).toBeGreaterThanOrEqual(8);
    expect(padding.y).toBeGreaterThanOrEqual(8);
    await expect(addTag).toHaveText('');
    const tagRect = (await addTag.boundingBox())!;
    expect(tagRect.width).toBe(tagRect.height);
    const reply = row.getByRole('button', { name: '回复', exact: true }).first();
    await reply.hover();
    await expect(reply).toHaveCSS('background-color', 'rgb(237, 242, 255)');
    expect(await row.boundingBox()).toEqual(before);
    await s.page.mouse.move(0, 0);
    await addTag.focus();
    await expect(actions).toHaveCSS('opacity', '1');
    await expect(addTag).toHaveCSS('opacity', '1');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('右栏头像覆盖原生行内宽度，保持正方形', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    const html = fixture('home.html').replace(
      '<div id="Rightbar">',
      '<div id="Rightbar"><div class="box"><img class="avatar" src="/avatar.png" style="width:48px;max-height:48px" alt="账号头像"></div>',
    );
    await s.goto('/', html);
    const avatar = s.page.getByAltText('账号头像');
    await expect(avatar).toHaveCSS('width', '36px');
    await expect(avatar).toHaveCSS('height', '36px');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('帖子预览上下贴满视口，保持原有正文宽度', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    await s.goto('/');
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const dialog = s.page.locator('.post-detail div[class*="_dialog_"]');
    await expect(dialog).toBeVisible();
    const rect = (await dialog.boundingBox())!;
    expect(rect.y).toBe(0);
    expect(rect.height).toBe(s.page.viewportSize()!.height);
    expect(rect.x).toBeGreaterThan(40);
    const main = await s.page.locator('.post-detail div[class*="_mainWrapper_"]').boundingBox();
    expect(main!.width).toBe(840);
    const toolbar = s.page.locator('.post-detail div[class*="_topbar_"]');
    await expect(toolbar.getByRole('navigation', { name: '帖子路径' })).toBeVisible();
    await expect(toolbar.getByRole('textbox', { name: '跳转楼层' })).toHaveAttribute(
      'placeholder',
      '—',
    );
    const heading = (await s.page.locator('.post-detail h1').boundingBox())!;
    expect(heading.y).toBeLessThanOrEqual(60);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('标签气泡贴近按钮，支持校验、保存和 Escape 返回外层帖子', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false, openTag: true },
    notes: [{ id: 'aaaaa', title: '--用户标签--' }],
    noteContent: { aaaaa: '--用户标签--{}' },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const header = s.page.locator('.post-detail .post-wrapper .header');
    await expect(header).toContainText('javen73');
    await header.hover();
    const trigger = header.getByRole('button', { name: '添加标签', exact: true });
    const alignment = await trigger.evaluate((el) => {
      const button = el.getBoundingClientRect();
      const byline = el.parentElement!.getBoundingClientRect();
      return Math.abs(button.y + button.height / 2 - (byline.y + byline.height / 2));
    });
    expect(alignment).toBeLessThanOrEqual(1);
    await trigger.click();
    const dialog = s.page.getByRole('dialog', { name: '添加标签', exact: true });
    const input = dialog.getByRole('textbox');
    await expect(input).toBeFocused();
    await expect(dialog).toHaveAttribute('aria-modal', 'false');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const anchor = (await trigger.boundingBox())!;
    const bubble = (await dialog.boundingBox())!;
    expect(bubble.width).toBe(300);
    expect(bubble.height).toBeLessThan(180);
    expect(bubble.y - anchor.y - anchor.height).toBeCloseTo(8, 0);
    await input.press('Enter');
    await expect(dialog.getByRole('alert')).toHaveText('请输入标签');
    await input.fill('测试标签');
    await input.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(header).toContainText('测试标签');
    expect(s.requests.some((r) => r.method === 'POST' && r.url.includes('/notes/edit/aaaaa'))).toBe(
      true,
    );
    await header.hover();
    await trigger.click();
    await input.fill('测试标签');
    await input.press('Enter');
    await expect(dialog.getByRole('alert')).toHaveText('标签已存在');
    await s.page.screenshot({ path: `${screenshots}/compact-a-tag.png` });
    await dialog.getByRole('button', { name: '关闭添加标签' }).focus();
    await s.page.keyboard.press('Shift+Tab');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await s.page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(s.page.locator('.post-detail')).toBeVisible();
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await s.page.keyboard.press('Escape');
    await expect(s.page.locator('.post-detail')).toBeHidden();
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('标签气泡在视口边缘向上避让，外部点击与滚动可收起且不增加滚动锁', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false, openTag: true },
    notes: [{ id: 'aaaaa', title: '--用户标签--' }],
    noteContent: { aaaaa: '--用户标签--{}' },
  });
  try {
    await s.goto('/t/1252074', asLoggedIn(fixture('topic_1252074.html')));
    const trigger = s.page
      .locator('.post-detail .post-wrapper .header')
      .getByRole('button', { name: '添加标签', exact: true });
    // 把真实入口放到桌面视口的右下边缘，复现长回复列表中的边界情况。
    await trigger.evaluate((el) => {
      Object.assign(el.style, {
        position: 'fixed',
        right: '12px',
        bottom: '12px',
        zIndex: '1005',
        opacity: '1',
        pointerEvents: 'auto',
      });
    });
    const dialog = s.page.getByRole('dialog', { name: '添加标签', exact: true });
    await trigger.click();
    await expect(dialog).toHaveAttribute('data-placement', 'top');
    const anchor = (await trigger.boundingBox())!;
    const bubble = (await dialog.boundingBox())!;
    expect(anchor.y - bubble.y - bubble.height).toBeCloseTo(8, 0);
    expect(bubble.x + bubble.width).toBeLessThanOrEqual(s.page.viewportSize()!.width - 12);
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('');
    await s.page.locator('.post-detail h1').click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await trigger.click();
    await dialog.getByRole('textbox').press('Tab');
    await dialog.getByRole('button', { name: '添加', exact: true }).press('Tab');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await s.page.mouse.move(500, 400);
    await s.page.mouse.wheel(0, 300);
    await expect(dialog).toBeHidden();
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('标签保存失败保留输入并可重试，夜间气泡沿用主题色', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false, openTag: true },
    notes: [{ id: 'aaaaa', title: '--用户标签--' }],
    noteContent: { aaaaa: '--用户标签--{}' },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    const header = s.page.locator('.post-detail .post-wrapper .header');
    await header.hover();
    await header.getByRole('button', { name: '添加标签', exact: true }).click();
    const dialog = s.page.getByRole('dialog', { name: '添加标签', exact: true });
    let fail = true;
    await s.context.route('**/notes/edit/aaaaa', async (route) => {
      if (route.request().method() === 'POST' && fail) {
        fail = false;
        await route.fulfill({ status: 200, body: '未保存' });
      } else await route.fallback();
    });
    const input = dialog.getByRole('textbox', { name: '标签', exact: true });
    await input.fill('可重试标签');
    await input.press('Enter');
    await expect(dialog.getByRole('alert')).toHaveText('保存失败，请稍后重试');
    await expect(input).toHaveValue('可重试标签');
    await expect(header).not.toContainText('可重试标签');
    await s.page.evaluate(() => document.documentElement.classList.add('dark'));
    await expect(dialog.locator('form')).toHaveCSS('background-color', 'rgb(23, 26, 33)');
    await expect(input).toHaveCSS('color', 'rgb(243, 244, 246)');
    await s.page.screenshot({ path: `${screenshots}/compact-a-tag-night.png` });
    await dialog.getByRole('button', { name: '添加', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(header).toContainText('可重试标签');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('系统提醒使用主题色，筛选、空态、焦点循环和滚动锁正常', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
    overrides: {
      '/notifications': () => ({
        body: '<html><body><div id="Main"><div class="box"><div class="header"><div class="fr"><span class="gray">2</span></div></div><div id="notifications"><div class="cell"><a href="/member/alice">alice</a> 回复了你<div class="payload">一条回复</div></div><div class="cell"><a href="/member/bob">bob</a> 感谢了你<div class="payload">一条感谢</div></div></div><div><a class="page_current">1</a><a class="page_normal" href="/notifications?p=2">2</a></div></div></div></body></html>',
      }),
    },
  });
  try {
    await s.goto('/', asLoggedIn(fixture('home.html')));
    const trigger = s.page.getByRole('link', { name: '通知，0 条未读' });
    await trigger.click();
    const dialog = s.page.getByRole('dialog', { name: '系统提醒' });
    await expect(dialog).toBeVisible();
    const close = dialog.getByRole('button', { name: '关闭系统提醒' });
    await expect(close).toBeFocused();
    await expect(dialog.getByRole('heading', { name: '系统提醒' })).toHaveCSS(
      'border-bottom-width',
      '0px',
    );
    await expect(dialog.locator('[class*="_modalHeader_"]')).toHaveCSS(
      'border-bottom-width',
      '0px',
    );
    await expect(dialog.getByRole('tab', { name: '全部' })).toHaveCSS('color', 'rgb(49, 91, 206)');
    await expect(dialog.locator('.payload').first()).toHaveCSS('font-size', '13px');
    await expect(dialog.getByRole('link', { name: 'alice' })).toHaveCSS('color', 'rgb(38, 51, 73)');
    await dialog.getByRole('link', { name: 'alice' }).hover();
    await expect(dialog.getByRole('link', { name: 'alice' })).toHaveCSS(
      'color',
      'rgb(49, 91, 206)',
    );
    await close.hover();
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await s.page.screenshot({ path: `${screenshots}/compact-a-notifications.png` });
    await dialog.getByRole('tab', { name: '感谢' }).click();
    await expect(dialog.getByText('一条感谢')).toBeVisible();
    await expect(dialog.getByText('一条回复')).toBeHidden();
    await dialog.getByRole('tab', { name: '收藏' }).click();
    await expect(dialog.getByText('暂无这类提醒')).toBeVisible();
    await close.focus();
    await s.page.keyboard.press('Shift+Tab');
    await expect(dialog.getByText('2', { exact: true }).first()).toBeFocused();
    await s.page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('收藏节点的封闭 Shadow DOM 使用扁平 hover，保留创作链接且关闭主题后恢复', async ({
  browser,
}) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    await s.page.addInitScript(() => {
      customElements.define(
        'node-sidebar',
        class extends HTMLElement {
          _shadowRoot: ShadowRoot;
          constructor() {
            super();
            this._shadowRoot = this.attachShadow({ mode: 'closed' });
            this._shadowRoot.innerHTML = `<style>:host{display:block}div.node{padding:5px 10px;margin:0 -10px;font-size:14px}div.node:hover{box-shadow:0 1px 4px #0002 inset}div.node .node_compose{float:right;visibility:hidden}div.node:hover .node_compose{visibility:visible}#avatar{width:24px;height:24px;display:inline-block}</style><div class="node"><div class="node_compose"><a id="linkCompose" href="/new/create"><img src="/static/compose.png" alt="New Topic"></a></div><a id="linkAvatar" href="/go/create"><div id="avatar"></div></a>&nbsp; <a id="linkTitle" href="/go/create">分享创造</a></div>`;
          }
        },
      );
    });
    await s.goto(
      '/',
      fixture('home.html').replace(
        '<div id="Rightbar">',
        '<div id="Rightbar"><div class="box"><div class="inner" id="nodes-sidebar"><node-sidebar nodename="create" nodetitle="分享创造"></node-sidebar></div></div>',
      ),
    );
    const node = s.page.locator('node-sidebar');
    await expect
      .poll(() =>
        node.evaluate(
          (el) =>
            (el as HTMLElement & { _shadowRoot: ShadowRoot })._shadowRoot.querySelectorAll('style')
              .length,
        ),
      )
      .toBe(2);
    const before = await node.boundingBox();
    await node.hover();
    await expect
      .poll(() =>
        node.evaluate(
          (el) =>
            getComputedStyle(
              (el as HTMLElement & { _shadowRoot: ShadowRoot })._shadowRoot.querySelector('.node')!,
            ).backgroundColor,
        ),
      )
      .toBe('rgb(237, 242, 255)');
    const hover = await node.evaluate((el) => {
      const root = (el as HTMLElement & { _shadowRoot: ShadowRoot })._shadowRoot;
      const row = root.querySelector('.node')!;
      return {
        shadow: getComputedStyle(row).boxShadow,
        background: getComputedStyle(row).backgroundColor,
        compose: root.querySelector('#linkCompose')!.getAttribute('href'),
      };
    });
    expect(hover).toEqual({
      shadow: 'none',
      background: 'rgb(237, 242, 255)',
      compose: '/new/create',
    });
    expect(await node.boundingBox()).toEqual(before);
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    await s.page
      .getByText('紧凑布局', { exact: true })
      .locator('..')
      .locator('[class*="_switch_"]')
      .click();
    await expect
      .poll(() =>
        node.evaluate(
          (el) =>
            (el as HTMLElement & { _shadowRoot: ShadowRoot })._shadowRoot.querySelectorAll('style')
              .length,
        ),
      )
      .toBe(1);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
