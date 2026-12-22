function imageUrl(src: string) {
  if (!src) return;
  try {
    const url = new URL(src, location.href);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {
    // 无效地址保留原样。
  }
}

export function imageButton(label: string) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'v2n-image-action';
  button.textContent = label;
  return button;
}

function offerImage(
  target: HTMLElement,
  src: string,
  label: string,
  show: (img: HTMLImageElement) => void,
) {
  const button = imageButton(label);
  target.after(button);
  button.onclick = () => {
    button.disabled = true;
    button.textContent = '加载中…';
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      img.onload = img.onerror = null;
      if (!button.isConnected) return;
      if (ok) {
        button.remove();
        show(img);
      } else {
        button.disabled = false;
        button.textContent = '重新加载图片';
      }
    };
    const timer = window.setTimeout(() => finish(false), 15000);
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.src = src;
  };
}

// 没有自动展开的图片直链保留原链接，按需加载。
export function offerLinkedImage(link: HTMLAnchorElement) {
  const url = imageUrl(link.href);
  if (!url) return;
  if (/^(?:www\.|m\.)?imgur\.com$/.test(url.hostname) && /^\/[a-z\d]{5,8}$/i.test(url.pathname)) {
    url.hostname = 'i.imgur.com';
    url.pathname += '.jpg';
  } else if (!/\.(?:png|jpe?g|gif|webp|avif)$/i.test(url.pathname)) return;
  offerImage(link, url.href, '加载图片', (img) => {
    img.setAttribute('originUrl', link.href);
    link.replaceChildren(img);
  });
}

/** 在正文、附言和回复中处理原生图片与链接转换图的加载错误。 */
export function onImageError(event: Event) {
  const img = event.target;
  if (
    !(img instanceof HTMLImageElement) ||
    img.hidden ||
    !img.closest('.topic_content, .reply_content') ||
    img.closest('.v2n-topic-card, button, .avatar')
  )
    return;
  const src = imageUrl(img.getAttribute('src') || img.currentSrc);
  if (!src) return;
  const original = imageUrl(img.getAttribute('originUrl') || '') ?? src;
  const link = document.createElement('a');
  link.textContent = '查看原图';
  link.href = original.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const wrapper = document.createElement('span');
  wrapper.className = 'v2n-image-fallback';
  wrapper.append(link);
  // 控件放在外层链接之后，避免点击时同时跳转或打开相册。
  img.hidden = true;
  (img.closest('a') ?? img).after(wrapper);
  offerImage(link, src.href, '重新加载图片', (loaded) => {
    loaded.alt = img.alt;
    loaded.className = img.className;
    loaded.style.cssText = img.style.cssText;
    if (img.hasAttribute('originUrl')) loaded.setAttribute('originUrl', original.href);
    img.replaceWith(loaded);
    wrapper.remove();
  });
}
