import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');

test('紧凑导航兼容新版收藏节点、真实关注入口和创作按钮，右栏不保留空分隔条', async ({
  browser,
}) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    const html = asLoggedIn(fixture('home.html')).replace(
      '<div id="Rightbar">',
      `<div id="Rightbar">
        <div class="box" id="qa-account">账号</div><div class="sep">\n </div>
        <div class="box" id="qa-create"><table><tr><td><a href="/write"><img src="/static/write.png" alt=""></a></td><td></td><td><a href="/write">创作新主题</a></td></tr></table></div>
        <div class="sep20">\n </div>
        <div class="box"><div id="nodes-sidebar"><node-sidebar nodename="create" nodetitle="分享创造"></node-sidebar></div></div>`,
    );
    await s.goto('/', html);
    await expect(s.page.locator('.v2n-node-link')).toHaveText(['分享创造']);
    await expect(
      s.page.getByRole('navigation', { name: '主导航' }).getByText('关注'),
    ).toHaveAttribute('href', '/?tab=members');
    const create = s.page.getByRole('link', { name: '创作新主题', exact: true });
    await expect(create).toHaveCSS('background-color', 'rgb(49, 91, 206)');
    await expect(s.page.locator('#qa-create td').first()).toBeHidden();
    const gap = await s.page.evaluate(() => {
      const account = document.querySelector('#qa-account')!.getBoundingClientRect();
      const create = document.querySelector('#qa-create')!.getBoundingClientRect();
      return create.top - account.bottom;
    });
    expect(gap).toBe(12);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('紧凑关注列表为空时仍挂载导航和设置，保留原站空态', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    const html = await s.page.evaluate(
      (source) => {
        // 使用原生页面结构构造空关注列表，避免把真实用户数据写入快照。
        const doc = new DOMParser().parseFromString(source, 'text/html');
        doc.querySelectorAll('#Main .item').forEach((el) => el.remove());
        const empty = doc.createElement('div');
        empty.className = 'inner';
        empty.textContent = '尚无关注主题';
        doc.querySelector('#Main .box')!.append(empty);
        return doc.documentElement.outerHTML;
      },
      asLoggedIn(fixture('home.html')),
    );
    await s.goto('/?tab=members', html);
    await expect(s.page.locator('#app')).toHaveCount(1);
    await expect(s.page.getByRole('link', { name: '脚本设置', exact: true })).toBeVisible();
    await expect(
      s.page.getByRole('navigation', { name: '主导航' }).getByText('关注'),
    ).toHaveAttribute('aria-current', 'page');
    await expect(s.page.getByText('尚无关注主题')).toBeVisible();
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    await expect(s.page.getByText('紧凑布局', { exact: true })).toBeVisible();
    // V2EX 会记住分类：返回不带 tab 的首页，仍可能显示关注内容。
    const remembered = html.replace(
      'href="/?tab=tech" class="tab_current">技术',
      'href="/?tab=members" class="tab_current">关注',
    );
    await s.goto('/', remembered);
    await expect(
      s.page.getByRole('navigation', { name: '主导航' }).getByText('关注'),
    ).toHaveAttribute('aria-current', 'page');
    await expect(s.page.locator('.v2n-feed-heading')).toHaveCount(0);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

for (const path of ['/', '/recent']) {
  test(`紧凑 A 在原站 CSS 下展示三栏和紧凑话题：${path}`, async ({ browser }) => {
    const s = await openSession(browser, { kind: 'full', siteStyles: true });
    try {
      await s.goto(path);
      await expect(s.page.getByRole('navigation', { name: '社区导航' })).toBeVisible();
      const first = s.page.locator('#Main .cell.item').first();
      const box = await first.boundingBox();
      expect(box!.height).toBeLessThanOrEqual(84);
      await expect(first.locator('.topic-link')).toHaveCSS('font-size', '16px');
      await expect(first.locator('.topic_info')).toHaveCSS('font-size', '12px');
      await expect(first.locator('.topic_info .node')).toHaveCSS('font-size', '12px');
      const layout = await s.page.evaluate(() => {
        const rect = (id: string) => document.getElementById(id)!.getBoundingClientRect();
        return {
          left: rect('Leftbar').right,
          main: rect('Main').left,
          right: rect('Rightbar').left,
          mainRight: rect('Main').right,
        };
      });
      expect(layout.left).toBeLessThan(layout.main);
      expect(layout.mainRight).toBeLessThan(layout.right);
      const alignment = await s.page.evaluate(() => {
        const main = document.querySelector('#Main > .box')!.getBoundingClientRect();
        const profile = document.querySelector('#Rightbar > .box')!.getBoundingClientRect();
        return Math.abs(main.top - profile.top);
      });
      expect(alignment).toBeLessThanOrEqual(1);
      await expect(s.page.getByText('发现，值得聊的事', { exact: true })).toHaveCount(0);
      await s.page.screenshot({
        path: `${screenshots}/compact-a-${path === '/' ? 'home' : 'recent'}.png`,
      });
      await s.page.setViewportSize({ width: 1040, height: 900 });
      expect(
        await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}

test('节点导航保留全部真实节点，关闭后恢复背景滚动和按钮焦点', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    await s.goto('/');
    const trigger = s.page.getByRole('button', { name: '浏览全部节点' });
    await trigger.click();
    const dialog = s.page.getByRole('dialog', { name: '探索节点' });
    await expect(dialog).toBeVisible();
    const nodes = await s.page.evaluate(() => {
      const paths = (root: Element) =>
        [...root.querySelectorAll<HTMLAnchorElement>('a[href^="/go/"]')].map((a) => a.pathname);
      return {
        original: [...new Set(paths(document.querySelector('[data-v2n-node-directory]')!))].sort(),
        panel: [...new Set(paths(document.querySelector('.v2n-node-dialog')!))].sort(),
      };
    });
    expect(nodes.original.length).toBeGreaterThan(200);
    expect(nodes.panel).toEqual(nodes.original);
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('hidden');
    await s.page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await s.page.evaluate(() => document.body.style.overflow)).toBe('');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('关闭主题时恢复宿主导航，简洁模式仍隐藏头像与元信息', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { homeTheme: false, viewType: 'simple' },
  });
  try {
    await s.goto('/');
    await s.page.locator('#app').waitFor({ state: 'attached' });
    await expect(s.page.locator('html')).not.toHaveClass(/v2n-compact/);
    await expect(s.page.locator('.v2n-sidebar')).toHaveCount(0);
    await expect(s.page.locator('#Main .item .avatar').first()).toBeHidden();
    await expect(s.page.locator('#Main .item .topic_info').first()).toBeHidden();
    await expect(s.page.locator('#Main .item .topic-link').first()).toBeVisible();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('登录后的通知显示真实未读数，并随原有提醒入口更新', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    const html = asLoggedIn(fixture('home.html')).replace(
      '<div id="Rightbar">',
      '<div id="Rightbar"><a href="/notifications">7 未读提醒</a>',
    );
    await s.goto('/', html);
    await expect(s.page.getByRole('link', { name: '通知，7 条未读' })).toBeVisible();
    await expect(s.page.getByText('7 未读提醒', { exact: true })).toBeVisible();
    await s.page.evaluate(() => {
      document.querySelector('#Rightbar a[href="/notifications"]')!.textContent = '2 未读提醒';
    });
    await expect(s.page.getByRole('link', { name: '通知，2 条未读' })).toBeVisible();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('帖子收藏与原生投票更新不会破坏操作栏布局或赞踩图标', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.goto('/t/1252074', asLoggedIn(fixture('topic_1252074.html')));
    const toolbar = s.page.locator('#app [class*="toolbar"]').filter({ hasText: 'Tweet' }).first();
    await expect(toolbar).toBeVisible();
    await expect(toolbar).toContainText('7,317 次浏览');
    await toolbar.getByText('收藏', { exact: true }).click();
    await expect(toolbar.getByText('取消收藏', { exact: true })).toBeVisible();
    await toolbar.getByText('取消收藏', { exact: true }).click();
    await expect(toolbar.getByText('收藏', { exact: true })).toBeVisible();
    await s.page.evaluate(() => {
      (window as unknown as { upVoteTopic: (id: number) => void }).upVoteTopic = (id) => {
        document.querySelector(`#topic_${id}_votes .vote`)!.innerHTML =
          '<li class="fa fa-chevron-up"></li> 25';
      };
    });
    const vote = toolbar.getByRole('link', { name: '赞同主题', exact: true });
    await vote.click();
    await expect(vote).toContainText('25');
    await expect(vote.locator('svg')).toHaveCount(1);
    await s.page.screenshot({ path: `${screenshots}/compact-a-post.png` });
    await expect(s.page.locator('.post-wrapper .header .avatar')).toHaveCSS('width', '32px');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('设置中关闭再启用主题，原生节点目录和紧凑导航能正确恢复', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    await s.goto('/');
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const toggle = s.page
      .getByText('紧凑布局', { exact: true })
      .locator('..')
      .locator('[class*="_switch_"]');
    await toggle.click();
    await expect(s.page.locator('html')).not.toHaveClass(/v2n-compact/);
    await expect(s.page.locator('.v2n-sidebar')).toHaveCount(0);
    await expect(s.page.locator('[data-v2n-node-directory]')).toHaveCount(0);
    await toggle.click();
    await expect(s.page.locator('html')).toHaveClass(/v2n-compact/);
    await expect(s.page.getByRole('navigation', { name: '社区导航' })).toBeVisible();
    await expect(s.page.locator('[data-v2n-node-directory]')).toBeHidden();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('夜间模式保持深色表面与清晰的主按钮文字', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    await s.goto(
      '/',
      fixture('home.html').replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">'),
    );
    await expect(s.page.locator('html')).toHaveClass(/dark/);
    await expect(s.page.locator('#Rightbar a.button').first()).toHaveCSS(
      'color',
      'rgb(23, 33, 58)',
    );
    await expect(s.page.locator('#Rightbar a.button').first()).toHaveCSS(
      'background-color',
      'rgb(164, 184, 255)',
    );
    await s.page.screenshot({ path: `${screenshots}/compact-a-night.png` });
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('自定义背景和帖子宽度在紧凑主题下仍然生效', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { customBgColor: '#f3e9dc', postWidth: '60rem' },
  });
  try {
    await s.goto('/t/1252074');
    await expect(s.page.locator('.post-wrapper')).toBeVisible();
    await expect(s.page.locator('#Wrapper')).toHaveCSS('background-color', 'rgb(243, 233, 220)');
    await expect(s.page.locator('.post-detail [class*="_mainWrapper_"]')).toHaveCSS(
      'width',
      '600px',
    );
    expect(
      await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
