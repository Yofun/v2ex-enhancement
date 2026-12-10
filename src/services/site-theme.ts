import { session } from '@/core/session';

export const NIGHT_KEY = 'v2n-night';
const DARK_MEDIA = '(prefers-color-scheme: dark)';

/** 新版原站的显式选择优先；旧页面兼容 html / body / Wrapper 的 Night 标记。 */
export function readSiteNight(
  systemDark = window.matchMedia?.(DARK_MEDIA).matches ?? false,
): boolean {
  const mode = document.documentElement?.dataset.siteTheme;
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  if (mode === 'auto') return systemDark;
  return [document.documentElement, document.body, document.getElementById('Wrapper')].some((el) =>
    el?.classList.contains('Night'),
  );
}

export function syncSiteTheme(): void {
  const night = readSiteNight();
  session.isNight = night;
  const root = document.documentElement;
  if (root.classList.contains('dark') !== night) root.classList.toggle('dark', night);
  try {
    localStorage.setItem(NIGHT_KEY, night ? '1' : '0');
  } catch {
    // 存储不可用时仍然即时切换。
  }
}

export const getSiteNightSnapshot = (): boolean => session.isNight;

/** 供 React 订阅，同步原站菜单、系统模式及旧版 Night 标记，不重建当前弹框。 */
export function subscribeSiteTheme(onChange: () => void): () => void {
  const update = () => {
    const previous = session.isNight;
    syncSiteTheme();
    if (previous !== session.isNight) onChange();
  };
  const observer = new MutationObserver((records) => {
    if (
      records.some(
        (record) =>
          record.attributeName === 'data-site-theme' ||
          (record.oldValue ?? '').split(/\s+/).includes('Night') !==
            (record.target as Element).classList.contains('Night'),
      )
    )
      update();
  });
  for (const target of [
    document.documentElement,
    document.body,
    document.getElementById('Wrapper'),
  ]) {
    if (target)
      observer.observe(target, {
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ['data-site-theme', 'class'],
      });
  }
  const media = window.matchMedia?.(DARK_MEDIA);
  media?.addEventListener('change', update);
  // 订阅建立前可能已切换一次，立即补齐，避免首次挂载的竞态。
  update();
  return () => {
    observer.disconnect();
    media?.removeEventListener('change', update);
  };
}
