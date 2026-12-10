import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');
const themes = [
  { preset: 'zyunt-paper', background: 'paper' },
  { preset: 'github-classic', background: 'grid' },
  { preset: 'nord', background: 'aurora' },
];

for (const { preset, background } of themes) {
  for (const dark of [false, true]) {
    test(`${preset} ${dark ? '深色' : '浅色'} 背景固定，不随滚动变形或遮挡内容`, async ({
      browser,
    }) => {
      const s = await openSession(browser, {
        kind: 'full',
        siteStyles: true,
        config: { themePreset: preset },
      });
      try {
        let home = fixture('home.html');
        if (dark) home = home.replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">');
        await s.goto('/', home);
        await expect(s.page.locator('html')).toHaveAttribute(
          'data-v2n-theme-background',
          background,
        );
        const decoration = () =>
          s.page.evaluate(() => {
            const css = getComputedStyle(document.body, '::before');
            const landscape = getComputedStyle(document.body, '::after');
            return {
              image: css.backgroundImage,
              position: css.position,
              top: css.top,
              height: css.height,
              mask: css.maskImage,
              pointerEvents: css.pointerEvents,
              opacity: css.opacity,
              landscape: {
                content: landscape.content,
                position: landscape.position,
                mask: landscape.maskImage,
                color: landscape.backgroundColor,
                pointerEvents: landscape.pointerEvents,
              },
            };
          });
        const before = await decoration();
        expect(before).toMatchObject({
          position: 'fixed',
          top: '64px',
          mask: 'none',
          pointerEvents: 'none',
          opacity: '1',
        });
        expect(before.image).toContain('radial-gradient');
        if (background !== 'grid') expect(before.image).toContain('data:image/svg+xml');
        if (background === 'paper') {
          expect(before.landscape).toMatchObject({
            content: '""',
            position: 'fixed',
            pointerEvents: 'none',
          });
          expect(before.landscape.mask).toContain('data:image/svg+xml');
        }
        const strip = { x: 0, y: 100, width: 12, height: 400 };
        const beforePixels = await s.page.screenshot({ clip: strip });
        await s.page.screenshot({
          path: `${screenshots}/background-${preset}-${dark ? 'dark' : 'light'}.png`,
        });
        await s.page.evaluate(() => window.scrollTo(0, 900));
        await expect.poll(() => s.page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
        expect(await decoration()).toEqual(before);
        expect(await s.page.screenshot({ clip: strip })).toEqual(beforePixels);
        await s.page.evaluate(() => window.scrollTo(0, 0));
        await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
        const picker = s.page.getByRole('region', { name: '主题设置' });
        await expect(picker.locator(`[data-background="${background}"]`)).toHaveCSS(
          'background-image',
          /radial-gradient/,
        );
        await picker.getByRole('button', { name: '选择 紧凑 A', exact: true }).click();
        await expect(s.page.locator('html')).not.toHaveAttribute('data-v2n-theme-background');
        expect((await decoration()).mask).toContain('data:image/svg+xml');
        expect((await decoration()).landscape.content).toBe('none');
        expect(s.errors).toEqual([]);
      } finally {
        await s.close();
      }
    });
  }
}
