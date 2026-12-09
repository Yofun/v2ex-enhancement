import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import githubTheme from '../themes/github.json' with { type: 'json' };
import nordTheme from '../themes/nord.json' with { type: 'json' };
import paper from '../themes/zyunt-paper.json' with { type: 'json' };
import { asLoggedIn, fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');
const remoteUrl = 'https://raw.githubusercontent.com/example/themes/main/custom.json';
const custom = { ...paper, id: 'remote-paper', name: '远程纸间' };
const jsonHeaders = { 'access-control-allow-origin': '*' };
const officialBase = 'https://raw.githubusercontent.com/Yofun/v2ex-enhancement/theme-configs';

for (const night of [false, true]) {
  test(`纸间统一界面字体，代码保留等宽，切换主题恢复原字体：${night ? '深色' : '浅色'}`, async ({
    browser,
  }) => {
    const topic = fixture('topic_1252074.html').replace(
      '<div class="topic_content">',
      '<div class="topic_content"><p>行内代码 <code id="font-inline-code">const value = 1;</code></p><pre id="font-pre"><code id="font-code"><span>const text = "字体验证";</span></code></pre>',
    );
    expect(topic).toContain('id="font-code"');
    const s = await openSession(browser, {
      kind: 'full',
      siteStyles: true,
      configUser: 'tester',
      config: { autoSignin: false, themePreset: 'zyunt-paper' },
      overrides: { '/t/1252074': () => ({ body: topic, contentType: 'text/html' }) },
    });
    try {
      await s.page.addInitScript(() => {
        customElements.define(
          'node-sidebar',
          class extends HTMLElement {
            _shadowRoot: ShadowRoot;
            constructor() {
              super();
              this._shadowRoot = this.attachShadow({ mode: 'closed' });
              this._shadowRoot.innerHTML =
                '<style>:host{display:block}.node{font-family:Arial,sans-serif}</style><div class="node"><a id="linkTitle" href="/go/create">分享创造</a></div>';
            }
          },
        );
      });
      let home = asLoggedIn(fixture('home.html')).replace(
        '<div id="Rightbar">',
        '<div id="Rightbar"><div class="box"><div id="nodes-sidebar"><node-sidebar></node-sidebar></div></div>',
      );
      if (night) home = home.replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">');
      await s.goto('/', home);
      await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'zyunt-paper');
      const paperFont = await s.page
        .locator('body')
        .evaluate((el) => getComputedStyle(el).fontFamily);
      expect(paperFont).toContain('Songti SC');
      for (const selector of [
        '#search',
        '.v2n-top-nav a',
        '.v2n-sidebar a',
        '#Main .topic-link',
        '#Rightbar .box',
        '[href="/xna"]',
      ]) {
        await expect(s.page.locator(selector).first()).toHaveCSS('font-family', paperFont);
      }
      expect(
        await s.page.locator('#Logo').evaluate((el) => getComputedStyle(el, '::after').fontFamily),
      ).toBe(paperFont);
      await expect(s.page.locator('.fa').first()).toHaveCSS('font-family', 'FontAwesome');
      await expect
        .poll(() =>
          s.page
            .locator('node-sidebar')
            .evaluate(
              (el) =>
                getComputedStyle(
                  (el as HTMLElement & { _shadowRoot: ShadowRoot })._shadowRoot.querySelector(
                    '#linkTitle',
                  )!,
                ).fontFamily,
            ),
        )
        .toBe(paperFont);
      await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
      const picker = s.page.getByRole('region', { name: '主题设置' });
      await expect(picker.getByRole('button', { name: '选择 纸间', exact: true })).toHaveCSS(
        'font-family',
        paperFont,
      );
      await s.page.screenshot({
        path: `${screenshots}/paper-font-settings-${night ? 'dark' : 'light'}.png`,
      });
      await s.page.locator('[class*="_setting-modal_"] [class*="_modal-header_"] svg').click();
      await s.page.locator('a[href*="/t/1252074"]').first().click();
      await expect(s.page.locator('#font-code')).toBeVisible();
      for (const selector of [
        '.post-wrapper h1',
        '.post-wrapper .topic_content p',
        '.comment-wrapper .reply_content',
        '.comment-wrapper [data-reply-author]',
        '.comment-wrapper [data-reply-footer]',
        '[data-reply-fold]',
        '.post-detail textarea',
      ]) {
        await expect(s.page.locator(selector).first()).toHaveCSS('font-family', paperFont);
      }
      for (const selector of ['#font-pre', '#font-code', '#font-code span', '#font-inline-code']) {
        await expect(s.page.locator(selector)).toHaveCSS('font-family', /ui-monospace.*monospace/);
      }
      await s.page.screenshot({
        path: `${screenshots}/paper-font-preview-${night ? 'dark' : 'light'}.png`,
      });
      await s.page.keyboard.press('Escape');
      await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
      await picker.getByRole('button', { name: '选择 GitHub', exact: true }).click();
      await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'github');
      await expect(s.page.locator('body')).not.toHaveCSS('font-family', paperFont);
      await picker.getByRole('button', { name: '选择 紧凑 A', exact: true }).click();
      await expect(s.page.locator('html')).not.toHaveAttribute('data-v2n-theme');
      await expect(s.page.locator('#search')).not.toHaveCSS('font-family', paperFont);
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}

for (const definition of [githubTheme, nordTheme]) {
  for (const night of [false, true]) {
    test(`${definition.name} 官方主题按需加载、缓存和更新，适配${night ? '深色' : '浅色'}页面`, async ({
      browser,
    }) => {
      const s = await openSession(browser, { kind: 'full', siteStyles: true });
      const url = `${officialBase}/${definition.id}.json`;
      const palette = night ? definition.dark : definition.light;
      const rgb = (hex: string) =>
        `rgb(${[1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)).join(', ')})`;
      try {
        let html = fixture('home.html');
        if (night) html = html.replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">');
        await s.goto('/', html);
        const downloads = () => s.requests.filter((r) => r.url === url).length;
        expect(downloads()).toBe(0);
        await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
        const picker = s.page.getByRole('region', { name: '主题设置' });
        await picker.getByRole('button', { name: `选择 ${definition.name}`, exact: true }).click();
        await expect(picker.getByText(`当前：${definition.name}`, { exact: true })).toBeVisible();
        await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', definition.id);
        await expect(s.page.locator('body')).toHaveCSS('background-color', rgb(palette.background));
        await expect(picker.getByRole('link', { name: '查看配置', exact: true })).toHaveAttribute(
          'href',
          url,
        );
        await expect(s.page.locator('[class*="_switch_"][class*="_active_"]')).toHaveCSS(
          'background-color',
          rgb(palette.accent),
        );
        const selectedLayout = s.page.locator('[class*="_radio-group2_"] [class*="_active_"]');
        await expect(selectedLayout).toHaveCSS('background-color', rgb(palette.accent));
        await expect(selectedLayout).toHaveCSS('color', rgb(palette.onAccent));
        expect(downloads()).toBe(1);
        await s.page.screenshot({
          path: `${screenshots}/theme-${definition.id}-settings-${night ? 'dark' : 'light'}.png`,
        });
        await s.page.reload();
        await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', definition.id);
        await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
        await expect(picker.getByText(`当前：${definition.name}`, { exact: true })).toBeVisible();
        expect(downloads()).toBe(1);
        await picker.getByRole('button', { name: '重新下载当前主题', exact: true }).click();
        await expect(
          picker.getByRole('button', { name: '重新下载当前主题', exact: true }),
        ).toBeEnabled();
        expect(downloads()).toBe(2);
        await s.page.reload();
        await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', definition.id);
        await s.page.locator('a[href*="/t/1252074"]').first().click();
        await expect(s.page.locator('.post-wrapper')).toHaveCSS(
          'background-color',
          rgb(palette.surface),
        );
        await expect(s.page.locator('.comment-wrapper .reply_content').first()).toHaveCSS(
          'color',
          rgb(palette.text),
        );
        await s.page.screenshot({
          path: `${screenshots}/theme-${definition.id}-preview-${night ? 'dark' : 'light'}.png`,
        });
        expect(downloads()).toBe(2);
        expect(s.errors).toEqual([]);
      } finally {
        await s.close();
      }
    });
  }
}

test('登录后慢速返回的云端设置不会覆盖刚选择的主题，未编辑的设置仍同步', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    configUser: 'tester',
    config: { autoSignin: false, openTag: false },
    notes: [{ id: 'bbbbb', title: '--config--' }],
    noteContent: {
      bbbbb: '--config--' + JSON.stringify({ themePreset: 'zyunt-paper', topReplyCount: 9 }),
    },
  });
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requested = new Promise<void>((resolve) => {
    started = resolve;
  });
  try {
    await s.context.route('**/notes/edit/bbbbb', async (route) => {
      if (route.request().method() === 'GET') {
        started();
        await gate;
      }
      await route.fallback();
    });
    await s.goto('/', asLoggedIn(fixture('home.html')));
    await requested;
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const picker = s.page.getByRole('region', { name: '主题设置' });
    await picker.getByRole('button', { name: '选择 Nord', exact: true }).click();
    await expect(picker.getByText('当前：Nord', { exact: true })).toBeVisible();
    release();
    await expect
      .poll(() =>
        s.page.evaluate(
          () => JSON.parse(localStorage.getItem('v2ex-config')!).tester.topReplyCount,
        ),
      )
      .toBe(9);
    await expect(picker.getByRole('button', { name: '选择 Nord', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'nord');
    expect(
      await s.page.evaluate(
        () => JSON.parse(localStorage.getItem('v2ex-config')!).tester.themePreset,
      ),
    ).toBe('nord');
    expect(s.errors).toEqual([]);
  } finally {
    release();
    await s.close();
  }
});

test('纸间首次从 GitHub 加载，刷新使用缓存，默认主题不发远程请求', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  try {
    await s.goto('/');
    expect((await s.gmCalls()).filter((r) => r.url.includes('githubusercontent'))).toEqual([]);
    const list = s.page.locator('#Main .box').first();
    await expect(list).toBeVisible();
    const width = (await list.boundingBox())!.width;
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const picker = s.page.getByRole('region', { name: '主题设置' });
    await s.page.screenshot({ path: `${screenshots}/theme-settings-before.png` });
    await picker.getByRole('button', { name: '选择 纸间', exact: true }).click();
    await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'zyunt-paper');
    await expect(s.page.locator('body')).toHaveCSS('background-color', 'rgb(244, 236, 216)');
    await expect(list).toHaveCSS('background-color', 'rgb(253, 250, 243)');
    await expect(s.page.locator('#Top')).toHaveCSS('background-color', 'rgb(244, 236, 216)');
    await expect(picker.getByRole('button', { name: '选择 纸间', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect((await list.boundingBox())!.width).toBe(width);
    await expect(s.page.locator('[class*="_switch_"][class*="_active_"]')).toHaveCSS(
      'background-color',
      'rgb(153, 80, 26)',
    );
    await s.page.screenshot({ path: `${screenshots}/theme-settings-paper.png` });
    await s.page.reload();
    await expect(s.page.locator('#app')).toBeAttached();
    await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'zyunt-paper');
    await s.page.screenshot({ path: `${screenshots}/theme-paper-home.png` });
    await s.page.locator('a[href*="/t/1252074"]').first().click();
    await expect(s.page.locator('.post-wrapper')).toHaveCSS(
      'background-color',
      'rgb(253, 250, 243)',
    );
    await expect(s.page.locator('.comment-wrapper [data-floor]').first()).toBeVisible();
    await s.page.screenshot({ path: `${screenshots}/theme-paper-preview.png` });
    await s.page.keyboard.press('Escape');
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    await picker.getByRole('button', { name: '选择 紧凑 A', exact: true }).click();
    await expect(s.page.locator('html')).not.toHaveAttribute('data-v2n-theme');
    await expect(s.page.locator('body')).toHaveCSS('background-color', 'rgb(245, 247, 250)');
    expect((await s.gmCalls()).filter((r) => r.url.includes('githubusercontent'))).toEqual([]);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('GitHub 主题按需下载、切换使用缓存、更新失败保留主题，离线刷新仍可用', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  let count = 0;
  try {
    await s.context.route(remoteUrl, (route) => {
      count++;
      return route.fulfill({
        status: count === 1 ? 200 : 503,
        contentType: 'application/json',
        headers: jsonHeaders,
        body: JSON.stringify(custom),
      });
    });
    await s.goto('/');
    expect(count).toBe(0);
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const picker = s.page.getByRole('region', { name: '主题设置' });
    await picker.getByRole('button', { name: '自定义主题', exact: true }).click();
    expect(count).toBe(0);
    await picker
      .getByLabel('GitHub 主题 JSON 链接')
      .fill('https://github.com/example/themes/blob/main/custom.json');
    await picker.getByRole('button', { name: '加载并应用', exact: true }).click();
    await expect(picker.getByText('当前：远程纸间', { exact: true })).toBeVisible();
    await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'remote-paper');
    expect(count).toBe(1);
    await picker.getByRole('button', { name: '选择 纸间', exact: true }).click();
    await picker.getByRole('button', { name: '自定义主题', exact: true }).click();
    await picker.getByRole('button', { name: '加载并应用', exact: true }).click();
    await expect(picker.getByText('当前：远程纸间', { exact: true })).toBeVisible();
    expect(count).toBe(1);
    await picker.getByRole('button', { name: '重新下载当前主题', exact: true }).click();
    await expect(picker.getByRole('alert')).toContainText('已保留当前主题');
    await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'remote-paper');
    expect(count).toBe(2);
    await s.page.reload();
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    await expect(picker.getByText('当前：远程纸间', { exact: true })).toBeVisible();
    expect(count).toBe(2);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('慢速下载不会覆盖之后选择的内置主题', async ({ browser }) => {
  const s = await openSession(browser, { kind: 'full', siteStyles: true });
  let release!: () => void;
  let started!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requestStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  try {
    await s.context.route(remoteUrl, async (route) => {
      started();
      await gate;
      await route.fulfill({
        contentType: 'application/json',
        headers: jsonHeaders,
        body: JSON.stringify(custom),
      });
    });
    await s.goto('/');
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const picker = s.page.getByRole('region', { name: '主题设置' });
    await picker.getByRole('button', { name: '自定义主题', exact: true }).click();
    await picker.getByLabel('GitHub 主题 JSON 链接').fill(remoteUrl);
    await picker.getByRole('button', { name: '加载并应用', exact: true }).click();
    await requestStarted;
    await expect(picker.getByRole('status')).toBeVisible();
    await picker.getByRole('button', { name: '选择 纸间', exact: true }).click();
    await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'zyunt-paper');
    const finished = s.page.waitForEvent('requestfinished', {
      predicate: (request) => request.url() === remoteUrl,
    });
    release();
    await finished;
    await s.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    await expect(picker.getByText('当前：纸间', { exact: true })).toBeVisible();
    await expect(s.page.locator('html')).toHaveAttribute('data-v2n-theme', 'zyunt-paper');
    expect(s.errors).toEqual([]);
  } finally {
    release();
    await s.close();
  }
});

test('纸间夜间主题统一独立页、回复与设置配色', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false, themePreset: 'zyunt-paper' },
  });
  try {
    await s.goto(
      '/t/1252074',
      fixture('topic_1252074.html')
        .replace(
          '<div id="Rightbar">',
          '<div id="Rightbar"><div class="box"><a class="balance_area" href="/balance">98</a></div>',
        )
        .replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">'),
    );
    await expect(s.page.locator('.post-wrapper')).toBeVisible();
    await expect(s.page.locator('#Rightbar .balance_area')).toHaveCSS(
      'background-color',
      'rgb(40, 33, 27)',
    );
    await expect(s.page.locator('#Rightbar .balance_area')).toHaveCSS('background-image', 'none');
    await expect(s.page.locator('#Rightbar .balance_area')).toHaveCSS('text-shadow', 'none');
    await expect(s.page.locator('body')).toHaveCSS('background-color', 'rgb(20, 17, 15)');
    await expect(s.page.locator('.post-wrapper')).toHaveCSS('background-color', 'rgb(30, 24, 20)');
    await expect(s.page.locator('.comment-wrapper .reply_content').first()).toHaveCSS(
      'color',
      'rgb(248, 240, 227)',
    );
    await s.page.locator('.comment-wrapper').scrollIntoViewIfNeeded();
    await s.page.screenshot({ path: `${screenshots}/theme-paper-standalone-dark.png` });
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    await expect(s.page.getByRole('region', { name: '主题设置' })).toBeVisible();
    await s.page.screenshot({ path: `${screenshots}/theme-settings-dark.png` });
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
