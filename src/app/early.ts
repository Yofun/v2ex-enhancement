import { applyTheme, restoreTheme } from '@/features/themes/theme';
import { NIGHT_KEY, readSiteNight } from '@/services/site-theme';
import homeThemeCss from '@/styles/home-theme.scss?inline';
import { createLogger } from '@/utils/logger';
import { injectStyle } from '@/utils/style';

export const HOME_THEME_KEY = 'v2n-home-theme';
const log = createLogger('boot');

// 广告卡片在页面一出现就隐藏，避免先闪一下再被 ad-filter 移除
const AD_CSS = `
#Rightbar > #pro-campaign-container { display: none !important; }
#Rightbar > .sep20:has(+ #pro-campaign-container) { display: none !important; }
`;

/**
 * 在 document-start 立即执行：注入首页主题样式并设置 html 上的 class，
 * 否则要等 DOMContentLoaded 和 React 挂载后才生效，页面会先以原样式闪现。
 * 返回撤销函数（非 PC 页面时使用）。
 */
export function earlyBoot(): () => void {
  const style = injectStyle(homeThemeCss + AD_CSS);
  const isHome = location.pathname === '/';
  const homeOn = isHome && localStorage.getItem(HOME_THEME_KEY) !== '0';
  const compactOn =
    localStorage.getItem(HOME_THEME_KEY) !== '0' &&
    (['/', '/recent', '/changes', '/v2hot'].includes(location.pathname) ||
      /^\/write\/?$/.test(location.pathname) ||
      /^\/settings(?:\/|$)/.test(location.pathname) ||
      /^\/(go|member|t)\//.test(location.pathname));
  const nightCached = localStorage.getItem(NIGHT_KEY) === '1';
  let addedDark = false;
  log.debug('提前注入样式', { homeOn, nightCached });
  const applyEarlyFlags = () => {
    const root = document.documentElement;
    if (!root) return false;
    if (homeOn) root.classList.add('v2n-home');
    if (compactOn) root.classList.add('v2n-compact');
    if (compactOn && /^\/settings(?:\/|$)/.test(location.pathname))
      root.classList.add('v2n-settings-page');
    const hasSiteTheme = ['light', 'dark', 'auto'].includes(root.dataset.siteTheme ?? '');
    const night = hasSiteTheme ? readSiteNight() : nightCached || readSiteNight();
    if (night) {
      addedDark = !root.classList.contains('dark');
      root.classList.add('dark');
    }
    restoreTheme();
    return true;
  };
  let observer: MutationObserver | undefined;
  if (!applyEarlyFlags()) {
    observer = new MutationObserver(() => {
      if (applyEarlyFlags()) observer?.disconnect();
    });
    observer.observe(document, { childList: true });
  }
  return () => {
    observer?.disconnect();
    log.debug('非 PC 页面，撤销提前注入的样式');
    style.remove();
    applyTheme(null);
    document.documentElement?.classList.remove('v2n-home');
    document.documentElement?.classList.remove('v2n-compact');
    document.documentElement?.classList.remove('v2n-settings-page');
    if (addedDark) document.documentElement?.classList.remove('dark');
  };
}
