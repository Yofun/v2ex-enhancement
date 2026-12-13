import { type Notice, parseNotices } from '@/parsers/notifications';
import { genDomFromHtmlString } from '@/utils/dom';

export interface NotificationPage {
  list: Notice[];
  total?: string;
  pages: string;
  bottom?: string;
}

export async function fetchNotificationPage(href: string): Promise<NotificationPage> {
  const res = await fetch(href);
  if (!res.ok) throw new Error('请求提醒失败');
  const htmlText = await res.text();
  const bottom = htmlText.match(/\bnotificationBottom\s*=\s*['"]?(\d+)/)?.[1];
  const body = genDomFromHtmlString(htmlText);
  const list = body.querySelector('#notifications');
  if (!list) throw new Error('[V2EX enhancement] 未找到提醒列表');
  const result: NotificationPage = { list: parseNotices(list), pages: '', bottom };
  const totalEls = body.querySelectorAll('#Main > .box > .header .fr .gray');
  if (totalEls.length) {
    result.total = Array.from(totalEls)
      .map((el) => el.textContent ?? '')
      .join('');
  }
  const pager = list.nextElementSibling;
  if (pager) {
    pager.querySelectorAll('.button').forEach((td) => {
      const onclick = td.getAttribute('onclick');
      if (onclick) {
        td.innerHTML = `<a href=${onclick.replace('location.href=', '')}>${td.innerHTML}</a>`;
        td.setAttribute('onclick', '');
      }
    });
    result.pages = pager.innerHTML;
  }
  return result;
}

/** 删除成功后只补本页最末的一条。补位失败不应复活已经删除的提醒。 */
export async function deleteNotification(
  page: NotificationPage,
  item: Notice,
): Promise<NotificationPage> {
  if (!item.deletion) return page;
  const { id, token } = item.deletion;
  const res = await fetch(`/delete/notification/${id}?once=${token}`, { method: 'POST' });
  if (!res.ok || res.redirected) throw new Error('删除提醒失败');
  const list = page.list.filter((n) => n !== item);
  const total = page.total?.replace(/[\d,]+/, (n) =>
    String(Math.max(0, Number(n.replaceAll(',', '')) - 1)),
  );
  const next = { ...page, list, total };
  if (page.bottom) {
    try {
      const below = await fetch(`/notifications/below/${page.bottom}`);
      if (!below.ok) return next;
      const holder = document.createElement('div');
      holder.innerHTML = await below.text();
      for (const notice of parseNotices(holder)) {
        if (!page.list.some((n) => n.id === notice.id)) list.push(notice);
      }
      next.bottom = below.headers.get('X-V2EX-New-Notification-Bottom') ?? undefined;
    } catch {
      // 下次打开弹框时重新获取本页。
    }
  }
  return next;
}

/** 原 `$("#money").parent().prev().replaceWith(html)`：刷新右上角的未读提醒入口 */
export function replaceNoticeEntry(html: string): void {
  const prev = document.querySelector('#money')?.parentElement?.previousElementSibling;
  if (!prev) return;
  prev.insertAdjacentHTML('beforebegin', html);
  prev.remove();
}
