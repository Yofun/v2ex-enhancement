/// <reference types="vite-plugin-monkey/client" />
// `$` 由 vite-plugin-monkey 提供：未授权/不存在时导出 undefined，被使用的 GM_* 会自动写入 @grant
import { GM_addStyle, GM_openInTab, GM_registerMenuCommand, GM_xmlhttpRequest } from '$';
const log = createLogger('gm');

import { createLogger } from '@/utils/logger';

export function gmAddStyle(css: string): HTMLStyleElement | undefined {
  if (typeof GM_addStyle !== 'function') return undefined;
  try {
    return GM_addStyle(css);
  } catch {
    // 脚本以 document-start 运行，部分管理器此时 document.head 还不存在会直接抛。
    // 不能让它掀翻整个脚本，交给 injectStyle 的 <style> 兜底。
    return undefined;
  }
}

/** 返回是否真的通过 GM_openInTab 打开 */
export function gmOpenInTab(url: string, options: { active: boolean }): boolean {
  if (typeof GM_openInTab !== 'function') return false;
  GM_openInTab(url, options);
  return true;
}

export function gmRegisterMenuCommand(name: string, callback: () => void): boolean {
  if (typeof GM_registerMenuCommand !== 'function') return false;
  GM_registerMenuCommand(name, callback);
  return true;
}

// 仅为已知图床提供匿名跨域回退，不对任意帖子链接发起特权请求。
const publicImageOrigins = new Set([
  'https://cdn.v2ex.com',
  'https://i.v2ex.co',
  'https://i.imgur.com',
  'https://cdn.tw93.fun',
]);

export async function gmPublicImage(url: URL, signal: AbortSignal): Promise<Blob> {
  if (
    typeof GM_xmlhttpRequest !== 'function' ||
    !publicImageOrigins.has(url.origin) ||
    url.username ||
    url.password
  )
    throw new Error('图片不可用');
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('图片不可用'));
    const handle = GM_xmlhttpRequest({
      method: 'GET',
      url: url.href,
      anonymous: true,
      responseType: 'blob',
      timeout: 6000,
      onload: (res) => (res.status === 200 && res.response ? resolve(res.response) : fail()),
      onerror: fail,
      ontimeout: fail,
      onabort: fail,
    });
    signal.addEventListener('abort', () => handle?.abort(), { once: true });
  });
}

/** 跨域 POST JSON（钉钉 webhook 等），失败静默 */
export function gmPostJson(url: string, data: unknown): void {
  if (typeof GM_xmlhttpRequest !== 'function') {
    log.warn('GM_xmlhttpRequest 不可用，跳过 POST', url);
    return;
  }
  GM_xmlhttpRequest({
    method: 'POST',
    url,
    headers: { 'Content-Type': 'application/json' },
    data: JSON.stringify(data),
    onerror: () => log.warn('POST 请求失败', url),
  });
}

/** 跨域 GET 文本：有 GM_xmlhttpRequest 时走它（不受 CORS 限制），否则退回 fetch */
export function gmGetText(
  url: string,
  options: { timeout?: number; anonymous?: boolean } = {},
): Promise<string> {
  if (typeof GM_xmlhttpRequest !== 'function') {
    // 没有 GM_xmlhttpRequest 时只剩 fetch，而它受 CORS 限制，跨域请求必然失败。
    // 与其发一个注定失败的请求、只留下一条 "Failed to fetch"，不如直接说清原因。
    if (new URL(url, location.href).origin !== location.origin) {
      return Promise.reject(
        new Error(
          'GM_xmlhttpRequest 不可用，无法跨域请求。开发模式下多半是脚本管理器里的开发脚本版本过旧，需要重新安装',
        ),
      );
    }
    return fetch(
      url,
      options.timeout ? { signal: AbortSignal.timeout(options.timeout) } : undefined,
    ).then((res) => {
      if (!res.ok) throw new Error(`请求失败 ${res.status}`);
      return res.text();
    });
  }
  log.debug('GET', url);
  return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
      method: 'GET',
      url,
      ...options,
      onload: (res) =>
        res.status >= 200 && res.status < 300
          ? resolve(res.responseText)
          : reject(new Error(`请求失败 ${res.status}`)),
      onerror: () => reject(new Error('网络错误')),
      ontimeout: () => reject(new Error('请求超时')),
    });
  });
}
