import { expect, test } from '@playwright/test';

import type { Session } from './harness';
import { openSession } from './harness';

async function prepare(s: Session, heights: number[]) {
  await s.goto('/');
  await s.page.evaluate((heights) => {
    document.getElementById('Main')!.style.minHeight = '6000px';
    const right = document.getElementById('Rightbar')!;
    right.replaceChildren(
      ...heights.map((height, index) => {
        const card = document.createElement('div');
        card.className = 'box';
        card.style.height = `${height}px`;
        card.textContent = `右侧卡片 ${index + 1}`;
        return card;
      }),
    );
  }, heights);
  await expect
    .poll(() => s.page.locator('#Rightbar').evaluate((el) => getComputedStyle(el).top))
    .toBe(
      await s.page
        .locator('#Rightbar')
        .evaluate(
          (el) => `${Math.min(80, innerHeight - el.getBoundingClientRect().height - 16)}px`,
        ),
    );
}

const geometry = (s: Session) =>
  s.page.evaluate(() => {
    const rect = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect().toJSON();
    return {
      left: rect('.v2n-sidebar'),
      right: rect('#Rightbar'),
      main: rect('#Main'),
      height: innerHeight,
    };
  });

test('左侧始终固定；长右栏先随页面滚动，到底后停住，列表继续滚动', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await prepare(s, [650, 600]);
    const initial = await geometry(s);
    await s.page.evaluate(() => window.scrollTo(0, 250));
    await expect
      .poll(async () => (await geometry(s)).right.top)
      .toBeCloseTo(initial.right.top - 250, 0);
    expect((await geometry(s)).left.top).toBeCloseTo(initial.left.top, 0);
    await s.page.evaluate(() => window.scrollTo(0, 1500));
    await expect
      .poll(async () => {
        const g = await geometry(s);
        return g.height - g.right.bottom;
      })
      .toBeCloseTo(16, 0);
    const stopped = await geometry(s);
    await s.page.evaluate(() => window.scrollTo(0, 2300));
    await expect
      .poll(async () => (await geometry(s)).main.top)
      .toBeCloseTo(stopped.main.top - 800, 0);
    const continued = await geometry(s);
    expect(continued.right.top).toBeCloseTo(stopped.right.top, 0);
    expect(continued.right.bottom).toBeCloseTo(stopped.right.bottom, 0);
    expect(continued.left.top).toBeCloseTo(initial.left.top, 0);
    expect(continued.left.left).toBeCloseTo(initial.left.left, 0);
    await s.page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await geometry(s)).right.top).toBeCloseTo(initial.right.top, 0);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('短右栏固定在 Header 下，左侧一直固定到页面底部且缩放后仍对齐网格', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await prepare(s, [140, 160]);
    for (const width of [1040, 1600]) {
      await s.page.setViewportSize({ width, height: 720 });
      await s.page.evaluate(() => window.scrollTo(0, 1500));
      await expect.poll(async () => (await geometry(s)).right.top).toBeCloseTo(80, 0);
      const aligned = await s.page.evaluate(() => {
        const host = document.getElementById('Leftbar')!.getBoundingClientRect();
        const menu = document.querySelector('.v2n-sidebar')!.getBoundingClientRect();
        return Math.abs(host.left - menu.left) < 1 && Math.abs(host.width - menu.width) < 1;
      });
      expect(aligned).toBe(true);
    }
    await s.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(async () => (await geometry(s)).left.top).toBeCloseTo(80, 0);
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});

test('右栏异步增高和窗口尺寸变化后重新计算停止位置，主题关闭时清理定位', async ({ browser }) => {
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    config: { autoSignin: false },
  });
  try {
    await prepare(s, [650, 600]);
    await s.page.evaluate(() => window.scrollTo(0, 2500));
    await expect
      .poll(async () => {
        const g = await geometry(s);
        return g.height - g.right.bottom;
      })
      .toBeCloseTo(16, 0);
    await s.page.locator('#Rightbar').evaluate((el) => {
      const extra = document.createElement('div');
      extra.className = 'box';
      extra.style.height = '400px';
      el.append(extra);
    });
    await expect
      .poll(async () => {
        const g = await geometry(s);
        return g.height - g.right.bottom;
      })
      .toBeCloseTo(16, 0);
    await s.page.setViewportSize({ width: 1280, height: 900 });
    await expect
      .poll(async () => {
        const g = await geometry(s);
        return g.height - g.right.bottom;
      })
      .toBeCloseTo(16, 0);
    await s.page.getByRole('link', { name: '脚本设置', exact: true }).click();
    const toggle = s.page
      .getByText('紧凑布局', { exact: true })
      .locator('..')
      .locator('[class*="_switch_"]');
    await toggle.click();
    await expect(s.page.locator('html')).not.toHaveClass(/v2n-compact/);
    expect(
      await s.page
        .locator('#Rightbar')
        .evaluate((el) => el.style.getPropertyValue('--v2n-rightbar-top')),
    ).toBe('');
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
