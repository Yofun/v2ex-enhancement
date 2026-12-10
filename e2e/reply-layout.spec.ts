import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { asLoggedIn, fixture, openSession } from './harness';

const screenshots = resolve(import.meta.dirname, '../output/playwright');

for (const mode of ['standalone', 'preview'] as const) {
  for (const night of [false, true]) {
    test(`回复排版保持正文对齐和时间操作左右分布：${mode} ${night ? 'dark' : 'light'}`, async ({
      browser,
    }) => {
      const s = await openSession(browser, {
        kind: 'full',
        siteStyles: true,
        configUser: 'tester',
        config: { autoSignin: false, showTopReply: false, postWidth: '90rem' },
      });
      try {
        let html = asLoggedIn(fixture(mode === 'standalone' ? 'topic_1252074.html' : 'home.html'));
        if (night) html = html.replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">');
        await s.goto(mode === 'standalone' ? '/t/1252074' : '/', html);
        if (mode === 'preview') {
          await s.page.locator('a[href*="/t/1252074"]').first().click();
        }
        const root = s.page
          .locator('.comment-wrapper > div > [data-floor]')
          .filter({ has: s.page.locator('[data-floor]') })
          .first();
        const child = root.locator('[data-floor]').first();
        await expect(child).toBeVisible();
        for (const [row, avatarSize] of [
          [root, 28],
          [child, 24],
        ] as const) {
          const entry = row.locator(':scope > [data-reply-entry]');
          const geometry = await entry.evaluate((el) => {
            const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
            const name = rect('strong a');
            const author = rect('[data-reply-author]');
            const body = rect('.reply_content');
            const footer = rect('[data-reply-footer]');
            const date = rect('.ago');
            const reply = rect('[data-reply-footer] button');
            const avatar = rect('.avatar img');
            return {
              aligned: Math.abs(name.left - body.left) < 1 && Math.abs(date.left - body.left) < 1,
              avatarLeft: avatar.right < name.left,
              avatarSize: { width: avatar.width, height: avatar.height },
              avatarCentered:
                Math.abs(avatar.top + avatar.height / 2 - name.top - name.height / 2) < 1,
              nameToBody: body.top - author.bottom,
              bodyToFooter: footer.top - body.bottom,
              bodyBelowName: body.top >= author.bottom,
              footerBelowBody: footer.top >= body.bottom,
              actionsRight: reply.left > footer.left + footer.width / 2,
              sharedFooterRow:
                Math.abs(date.top + date.height / 2 - reply.top - reply.height / 2) < 1,
              overflow:
                el.querySelector('.reply_content')!.scrollWidth >
                el.querySelector('.reply_content')!.clientWidth,
            };
          });
          expect(geometry).toEqual({
            aligned: true,
            avatarLeft: true,
            avatarSize: { width: avatarSize, height: avatarSize },
            avatarCentered: true,
            nameToBody: 1,
            bodyToFooter: 2,
            bodyBelowName: true,
            footerBelowBody: true,
            actionsRight: true,
            sharedFooterRow: true,
            overflow: false,
          });
          await expect(entry.locator('.reply_content')).toHaveCSS(
            'color',
            night ? 'rgb(243, 244, 246)' : 'rgb(29, 40, 59)',
          );
          await expect(entry.locator('.reply_content')).toHaveCSS('font-size', '14px');
          await expect(entry.locator('.ago')).toHaveCSS('font-size', '12px');
        }
        const contextLink = child
          .locator(':scope > [data-reply-entry] .reply_content')
          .getByRole('button', { name: /跳转到 .+ 的第 .+ 楼回复/ });
        await expect(contextLink).toBeVisible();
        await root.scrollIntoViewIfNeeded();
        await s.page.mouse.move(0, 0);
        await s.page.screenshot({
          path: `${screenshots}/reply-layout-${mode}-${night ? 'dark' : 'light'}.png`,
        });
        await contextLink.click();
        await expect(root).toHaveClass(/ding/);
        const fold = root.locator(':scope > [data-reply-entry] [data-reply-fold]');
        await fold.click();
        await expect(child).toBeHidden();
        await expect(root.locator(':scope > [data-reply-entry] .reply_content')).toBeVisible();
        await expect(fold).toHaveAttribute('aria-expanded', 'false');
        await fold.click();
        await expect(child).toBeVisible();
        expect(s.errors).toEqual([]);
      } finally {
        await s.close();
      }
    });
  }
}

test('Markdown 子回复的对象和首段在同一行，窄阅读宽度保留段落和代码块', async ({ browser }) => {
  const original =
    '<div class="reply_content">@<a href="/member/TheNine">TheNine</a> 给 NAS 备了，没给电脑...</div>';
  const markdown = `<div class="reply_content"><div class="markdown_body"><p>@<a href="/member/TheNine">TheNine</a> 给 NAS 备了，没给电脑...</p><p>这是另一个段落，正文应独立换行。</p><blockquote><p>引用仍然单独成块。</p></blockquote><pre><code>${'const backup = true; '.repeat(20)}</code></pre></div></div>`;
  const html = asLoggedIn(fixture('topic_1252074.html'));
  expect(html).toContain(original);
  const s = await openSession(browser, {
    kind: 'full',
    siteStyles: true,
    configUser: 'tester',
    config: { autoSignin: false, postWidth: '60rem', showTopReply: false },
  });
  try {
    await s.goto(
      '/t/1252074',
      html
        .replace(original, markdown)
        .replace(
          '<div class="reply_content">@<a href="/member/javen73">javen73</a> 这是你的问题</div>',
          '<div class="reply_content">@<a href="/member/javen73">javen73</a></div>',
        )
        .replace('<html lang="zh-CN">', '<html lang="zh-CN" class="Night">'),
    );
    const content = s.page.locator('.comment-wrapper .c_13 > [data-reply-entry] .reply_content');
    await expect(content).toBeVisible();
    const lines = await content.evaluate((el) => {
      const prefix = document.createRange();
      prefix.selectNodeContents(el.querySelector('button')!);
      const first = el.querySelector('.markdown_body > p')!;
      const text = document.createRange();
      text.setStart(first.firstChild!, 0);
      text.setEnd(first.firstChild!, 1);
      const firstChar = text.getBoundingClientRect();
      const next = el.querySelector('.markdown_body > p:nth-child(2)')!.getBoundingClientRect();
      const code = el.querySelector('pre')!;
      return {
        inline: Math.abs(firstChar.top - prefix.getBoundingClientRect().top) < 1,
        separated: next.top >= firstChar.bottom,
        overflow: el.scrollWidth > el.clientWidth,
        codeFits: code.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1,
      };
    });
    expect(lines).toEqual({ inline: true, separated: true, overflow: false, codeFits: true });
    await expect(content.locator('a[href="/member/TheNine"]')).toHaveCount(0);
    await expect(
      s.page.locator('.comment-wrapper .c_15 > [data-reply-entry] .reply_content'),
    ).toHaveText('@javen73');
    await content.scrollIntoViewIfNeeded();
    await s.page.screenshot({ path: `${screenshots}/reply-layout-markdown-dark.png` });
    expect(s.errors).toEqual([]);
  } finally {
    await s.close();
  }
});
