import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');
const longTitle =
  '较长的主题标题仍然可以完整读取，卡片内只显示两行摘要，避免单个条目占据过多空间。';

test('左侧菜单分组清晰，长节点名不会溢出，短窗口中底部入口始终可用', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    const links = Array.from(
      { length: 8 },
      (_, index) =>
        `<a href="/go/node${index}">${index === 0 ? '一个名字比较长但需要完整显示的收藏节点' : `收藏节点 ${index}`}</a>`,
    ).join('');
    const html = asLoggedIn(fixture('home.html')).replace(
      '<div id="Rightbar">',
      `<div id="Rightbar"><div class="box"><div id="nodes-sidebar">${links}</div></div>`,
    );
    await s.page.setViewportSize({ width: 1280, height: 440 });
    await s.goto('/', html);
    const sidebar = s.page.getByRole('navigation', { name: '社区导航' });
    await expect(sidebar.getByRole('region', { name: '社区', exact: true })).toBeVisible();
    await expect(sidebar.getByRole('region', { name: '个人', exact: true })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: '发现', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await sidebar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const button = sidebar.getByRole('button', { name: '浏览全部节点' });
    const before = await button.boundingBox();
    expect(before!.y + before!.height).toBeLessThan(440);
    const groups = sidebar.locator('.v2n-sidebar-groups');
    expect(await groups.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await groups.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await button.boundingBox()).toEqual(before);
    await button.click();
    await expect(s.page.getByRole('dialog', { name: '探索节点' })).toBeVisible();
    await s.page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

// 复现原站 250px 活跃度条和异步最近浏览组件中的 sep20。
function sidebarFixture() {
  return asLoggedIn(fixture('home.html')).replace(
    '<div id="Rightbar">',
    `<div id="Rightbar">
    <div class="box" id="qa-profile">
      <div class="cell">
        <table width="100%"><tr><td width="48"><img class="avatar" src="/static/avatar.png" alt="tester"></td><td width="10"></td><td><a href="/member/tester">tester</a></td></tr></table>
        <div class="sep10"></div>
        <table width="100%"><tr><td width="33%">3<br>节点收藏</td><td width="34%">11<br>主题收藏</td><td width="33%">0<br>特别关注</td></tr></table>
      </div>
      <div class="cell" id="member-activity"><div class="member-activity-bar"><div class="member-activity-fourth" style="width:100%"></div></div></div>
      <div class="cell flex-one-row" style="padding:7px 10px"><a href="/notifications">0 未读提醒</a><a class="balance_area" href="/balance">98</a></div>
    </div>
    <div class="sep20">\n</div>
    <div id="my-recent-topics"><div class="box" id="qa-recent">
      <div class="cell">最近查看过的主题</div>
      <div class="cell"><table width="100%"><tr><td width="24"><img src="/static/avatar.png" alt="tester"></td><td width="10"></td><td><span class="item_hot_topic_title"><a href="/t/1252074">${longTitle}</a></span></td></tr></table></div>
    </div><div class="sep20">\n</div></div>
    <div class="box" id="qa-next"><div class="inner">我收藏的节点</div></div>
    <div class="sep20">\n</div>`,
  );
}

test('Butter Hatch：切换保留原生活跃度，个人信息使用浅米色面板', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false },
  });
  try {
    await s.page.setViewportSize({ width: 1440, height: 960 });
    await s.goto(
      '/',
      sidebarFixture().replace(
        'class="member-activity-fourth" style="width:100%"',
        'class="member-activity-fourth" style="width:37%"',
      ),
    );
    const settings = s.page.getByRole('link', { name: '脚本设置', exact: true });
    await settings.click();
    await s.page.getByRole('button', { name: '选择 Butter Hatch' }).click();
    const card = s.page.locator('#qa-profile');
    await expect(card).toHaveCSS('background-color', 'rgb(247, 245, 236)');
    await expect(card).toHaveCSS('box-shadow', 'none');
    await s.page.mouse.click(20, 200);
    await expect(s.page.getByRole('region', { name: '主题设置' })).toBeHidden();
    const fill = card.locator('.member-activity-fourth');
    expect(
      await fill.evaluate(
        (el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width,
      ),
    ).toBeCloseTo(0.37, 2);
    await s.page.screenshot({ path: screenshots + '/butter-hatch-home.png' });
    await s.page.setViewportSize({ width: 1040, height: 760 });
    const count = s.page.locator('#Main .cell.item a[class^="count_"]').first();
    await expect(count).toHaveCSS('white-space', 'nowrap');
    expect(await s.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      1040,
    );
    await settings.click();
    await s.page.getByRole('button', { name: '选择 紧凑 A' }).click();
    await expect(s.page.locator('html')).not.toHaveAttribute('data-v2n-theme', 'butter-hatch');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

for (const variant of ['default', 'paper-light', 'paper-dark'] as const) {
  test(`个人卡片进度条自适应且内嵌间距一致，异步面板不重复留白：${variant}`, async ({
    browser,
  }) => {
    const paper = variant !== 'default';
    const s = await openSession(browser, {
      kind: 'full',
      siteStyles: true,
      configUser: 'tester',
      config: { autoSignin: false, themePreset: paper ? 'zyunt-paper' : 'default' },
    });
    try {
      let html = sidebarFixture();
      if (variant === 'paper-dark')
        html = html.replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">');
      await s.goto('/', html);
      await expect(s.page.locator('.v2n-sidebar')).toBeVisible();
      if (paper)
        await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme-texture', 'paper');
      const progress = s.page.locator('#member-activity');
      for (const width of [252, 200]) {
        await s.page.locator('#Wrapper > .content').evaluate((el, width) => {
          (el as HTMLElement).style.setProperty(
            'grid-template-columns',
            `156px minmax(0,1fr) ${width}px`,
            'important',
          );
        }, width);
        const geometry = await progress.evaluate((el) => {
          const card = el.parentElement!;
          const parent = card.getBoundingClientRect();
          const bar = el.querySelector('.member-activity-bar')!;
          const fill = bar.firstElementChild!.getBoundingClientRect();
          const track = bar.getBoundingClientRect();
          const footer = card.lastElementChild!.getBoundingClientRect();
          return {
            left: track.left - parent.left,
            right: parent.right - track.right,
            fillFits: fill.left >= track.left && fill.right <= track.right + 1,
            noOverflow: card.scrollWidth <= card.clientWidth && el.scrollWidth <= el.clientWidth,
            belowFooter: track.top >= footer.bottom,
          };
        });
        expect(geometry).toEqual({
          left: 15,
          right: 15,
          fillFits: true,
          noOverflow: true,
          belowFooter: true,
        });
        const gaps = await s.page.evaluate(() => {
          const profile = document.querySelector('#qa-profile')!.getBoundingClientRect();
          const recent = document.querySelector('#qa-recent')!.getBoundingClientRect();
          const next = document.querySelector('#qa-next')!.getBoundingClientRect();
          return [recent.top - profile.bottom, next.top - recent.bottom];
        });
        expect(gaps).toEqual([12, 12]);
      }
      const fill = progress.locator('.member-activity-fourth');
      await fill.evaluate((el) => ((el as HTMLElement).style.width = '37%'));
      const portion = await fill.evaluate(
        (el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width,
      );
      expect(portion).toBeCloseTo(0.37, 2);
      await fill.evaluate((el) => ((el as HTMLElement).style.width = '150%'));
      expect(
        await fill.evaluate(
          (el) =>
            el.getBoundingClientRect().width <= el.parentElement!.getBoundingClientRect().width,
        ),
      ).toBe(true);
      await s.page
        .locator('#Wrapper > .content')
        .evaluate((el) => (el as HTMLElement).style.removeProperty('grid-template-columns'));
      await fill.evaluate((el) => ((el as HTMLElement).style.width = '100%'));
      if (paper) {
        const title = s.page.locator('#qa-recent .item_hot_topic_title');
        const height = await title.evaluate((el) => ({
          actual: el.getBoundingClientRect().height,
          max: parseFloat(getComputedStyle(el).lineHeight) * 2,
        }));
        expect(height.actual).toBeLessThanOrEqual(height.max + 1);
        await expect(s.page.getByRole('link', { name: longTitle, exact: true })).toBeVisible();
        await expect(s.page.getByRole('link', { name: longTitle, exact: true })).toHaveCSS(
          'text-shadow',
          'none',
        );
      }
      await s.page.screenshot({ path: `${screenshots}/sidebar-refined-${variant}.png` });
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}
