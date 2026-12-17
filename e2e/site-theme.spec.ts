import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const themes = [
  { preset: 'default', light: 'rgb(245, 247, 250)', dark: 'rgb(15, 17, 21)' },
  { preset: 'zyunt-paper', light: 'rgb(244, 236, 216)', dark: 'rgb(20, 17, 15)' },
  { preset: 'github-classic', light: 'rgb(246, 248, 250)', dark: 'rgb(28, 33, 40)' },
  { preset: 'butter-hatch', light: 'rgb(240, 234, 216)', dark: 'rgb(30, 28, 25)' },
  { preset: 'nord', light: 'rgb(236, 239, 244)', dark: 'rgb(46, 52, 64)' },
];

for (const theme of themes) {
  test(`${theme.preset} 跟随原站手动与系统切换，帖子和草稿保持原样`, async ({ browser }) => {
    const s = await openSession(browser, {
      kind: 'full',
      siteStyles: true,
      configUser: 'tester',
      config: { autoSignin: false, themePreset: theme.preset },
    });
    try {
      await s.page.emulateMedia({ colorScheme: 'light' });
      const home = asLoggedIn(fixture('home.html')).replace(
        '<html lang="zh-CN">',
        '<html lang="zh-CN" data-site-theme="light">',
      );
      await s.goto('/', home);
      await expect(s.page.locator('body')).toHaveCSS('background-color', theme.light);
      await s.page.locator('a[href*="/t/1252074"]').first().click();
      const card = s.page.locator('.post-wrapper');
      await expect(card.locator('.topic_content').first()).toBeVisible();
      const editor = s.page.locator('.post-detail textarea').last();
      await editor.fill('切换主题保留这段草稿');
      const savedCard = await card.elementHandle();

      const select = async (mode: string, expectedDark: boolean) => {
        // 使用真实原站的状态边界，不能直接添加脚本自己的 .dark 类。
        await s.page.evaluate((value) => {
          document.documentElement.dataset.siteTheme = value;
          document.getElementById('Wrapper')!.classList.toggle('Night', value === 'dark');
        }, mode);
        await expect(s.page.locator('body')).toHaveCSS(
          'background-color',
          expectedDark ? theme.dark : theme.light,
        );
        if (theme.preset === 'butter-hatch') {
          await expect(card).toHaveCSS('background-color', expectedDark ? theme.dark : theme.light);
          const appendix = card.locator('.subtle').first();
          await expect(appendix).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          await expect(appendix).toHaveCSS('border-top-style', 'dashed');
          await expect(appendix).toHaveCSS('border-left-width', '0px');
          const body = await card.locator('.topic_content').first().boundingBox();
          const note = await appendix.locator('.topic_content').boundingBox();
          expect(note!.x).toBeCloseTo(body!.x, 0);
        }
        expect(await s.page.evaluate(() => localStorage.getItem('v2n-night'))).toBe(
          expectedDark ? '1' : '0',
        );
        await expect(editor).toHaveValue('切换主题保留这段草稿');
        expect(await card.evaluate((el, saved) => el === saved, savedCard)).toBe(true);
      };
      await select('dark', true);
      await select('light', false);
      await s.page.emulateMedia({ colorScheme: 'dark' });
      await select('auto', true);
      await s.page.emulateMedia({ colorScheme: 'light' });
      await expect(s.page.locator('body')).toHaveCSS('background-color', theme.light);
      await expect(editor).toHaveValue('切换主题保留这段草稿');
      await select('dark', true);
      await select('light', false);
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}

for (const mode of ['light', 'dark', 'auto']) {
  test(`首次加载 ${mode} 模式优先于旧缓存和 Night 标记`, async ({ browser }) => {
    const s = await openSession(browser, {
      kind: 'full',
      siteStyles: true,
      config: { themePreset: 'zyunt-paper' },
      storage: { 'v2n-night': mode === 'light' ? '1' : '0' },
    });
    try {
      await s.page.emulateMedia({ colorScheme: 'dark' });
      const home = fixture('home.html')
        .replace('<html lang="zh-CN">', `<html lang="zh-CN" data-site-theme="${mode}">`)
        .replace('<div id="Wrapper">', '<div id="Wrapper" class="Night">');
      await s.goto('/', home);
      await expect(s.page.locator('body')).toHaveCSS(
        'background-color',
        mode === 'light' ? themes[1].light : themes[1].dark,
      );
      expect(await s.page.evaluate(() => localStorage.getItem('v2n-night'))).toBe(
        mode === 'light' ? '0' : '1',
      );
      expect(s.errors).toEqual([]);
    } finally {
      await s.close();
    }
  });
}
