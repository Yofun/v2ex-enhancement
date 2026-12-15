import type { Post } from '@/core/types';
import { gmPublicImage } from '@/utils/gm';

import { type FloorRange, makePoster } from './poster';
import type { ExportTheme } from './themes';

async function readImage(src: string, avatar: boolean, signal: AbortSignal) {
  if (!src) throw new Error();
  const url = new URL(src, location.href);
  if (!['https:', 'data:', 'blob:'].includes(url.protocol)) throw new Error();
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(7000)]);
  const res = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: timeout,
  }).catch(() => null);
  const file = res?.ok ? await res.blob() : await gmPublicImage(url, timeout);
  if (!file.type.startsWith('image/') || file.size > 12 * 1024 * 1024) throw new Error();
  const bitmap = await createImageBitmap(file);
  try {
    signal.throwIfAborted();
    const factor = Math.min(1, (avatar ? 80 : 1000) / bitmap.width, 4096 / bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * factor));
    canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL('image/webp', 0.92), width: bitmap.width };
  } finally {
    bitmap.close();
  }
}

async function embedImages(root: HTMLElement, signal: AbortSignal) {
  const queue = [...root.querySelectorAll('img')];
  let missing = 0;
  async function worker() {
    while (queue.length) {
      signal.throwIfAborted();
      const img = queue.shift()!;
      const avatar = img.classList.contains('pic');
      try {
        const { data, width } = await readImage(img.dataset.src!, avatar, signal);
        delete img.dataset.src;
        img.src = data;
        if (!avatar) img.width = width;
        await img.decode();
      } catch {
        const label = document.createElement('span');
        label.className = img.className;
        label.textContent = avatar ? img.alt : '〔' + img.alt + '未加载〕';
        if (!avatar) missing++;
        img.replaceWith(label);
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  return missing;
}

export function dimensions(height: number) {
  // 控制长边和画布内存，避免超长图被浏览器静默截断。
  if (!height || height > 16384) throw new Error('长图超出尺寸限制，请减少回复楼层。');
  const scale = Math.min(2, 16384 / height);
  return { width: Math.floor(540 * scale), height: Math.floor(height * scale) };
}

export async function renderPoster(
  post: Post,
  theme: ExportTheme,
  range: FloorRange | undefined,
  signal: AbortSignal,
) {
  const root = makePoster(post, theme, range);
  const missing = await embedImages(root, signal);
  signal.throwIfAborted();
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;top:0;left:-10000px;visibility:hidden;pointer-events:none';
  host.attachShadow({ mode: 'closed' }).append(root);
  document.body.append(host);
  let height: number;
  try {
    height = Math.ceil(root.getBoundingClientRect().height);
  } finally {
    host.remove();
  }
  const size = dimensions(height);
  const content = new XMLSerializer().serializeToString(root);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 540 ${height}" preserveAspectRatio="none"><foreignObject width="540" height="${height}">${content}</foreignObject></svg>`;
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布，请缩小截图范围。');
  ctx.drawImage(image, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (file) => (file ? resolve(file) : reject(new Error('PNG 生成失败，请缩小范围。'))),
      'image/png',
    ),
  );
  return { ...size, blob, missing };
}
