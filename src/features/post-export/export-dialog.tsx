import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { createPortal } from 'react-dom';

import { Icon } from '@/components/base/icon';
import type { Post } from '@/core/types';
import { usePageScrollLock } from '@/hooks/use-page-scroll-lock';

import styles from './export-dialog.module.scss';
import { renderPoster } from './render';
import { type ExportTheme, landscape, themes } from './themes';

type Result = Awaited<ReturnType<typeof renderPoster>> & { url: string };

export function ExportDialog({ post, close }: { post: Post; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState<ExportTheme>('sunrise');
  const [include, setInclude] = useState(false);
  const min = post.replyList[0]?.floor ?? 1;
  const max = post.replyList.at(-1)?.floor ?? 0;
  const [from, setFrom] = useState(String(min));
  const [to, setTo] = useState(String(Math.min(min + 9, max)));
  const request = useMemo(
    () => ({ post, theme, range: include ? { from: Number(from), to: Number(to) } : undefined }),
    [post, theme, include, from, to],
  );
  const [result, setResult] = useState<{
    request: typeof request;
    image?: Result;
    error?: string;
  }>();
  const [message, setMessage] = useState<{ image: Result; text: string }>();
  const image = result?.request === request ? result.image : undefined;
  const feedback = message && message.image === image ? message.text : '';
  const { range } = request;
  const invalid =
    range &&
    (!Number.isInteger(range.from) ||
      !Number.isInteger(range.to) ||
      range.from < min ||
      range.to > max ||
      range.from > range.to);
  const error = invalid
    ? `请输入 ${min} 到 ${max} 之间的有效楼层范围。`
    : result?.request === request
      ? result.error
      : undefined;
  usePageScrollLock(true);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (invalid) return;
    const controller = new AbortController();
    let url: string;
    const timer = window.setTimeout(async () => {
      try {
        const file = await renderPoster(
          request.post,
          request.theme,
          request.range,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(file.blob);
        setResult({ request, image: { ...file, url } });
      } catch (e) {
        if (!controller.signal.aborted)
          setResult({
            request,
            error:
              e instanceof Error && !(e instanceof DOMException)
                ? e.message
                : '长图生成失败，请重试或缩小范围。',
          });
      }
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [request, invalid]);

  const copy = async () => {
    if (!image) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': image.blob })]);
      setMessage({ image, text: '图片已复制，可以直接粘贴分享。' });
    } catch {
      setMessage({ image, text: '无法写入剪贴板，请允许剪贴板权限或下载 PNG。' });
    }
  };

  const download = () => {
    if (!image) return;
    const link = document.createElement('a');
    link.href = image.url;
    link.download = `V2EX-${post.id}-${themes[theme].name}.png`;
    link.click();
  };

  return createPortal(
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-label="导出长图"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={styles.layout}>
        <div className={styles.preview} tabIndex={0} aria-label="长图预览">
          {image ? (
            <img src={image.url} alt="长图预览" />
          ) : (
            <span role="status">{error || '正在生成长图…'}</span>
          )}
        </div>
        <div className={styles.options}>
          <div className={styles.heading}>
            导出长图
            <button
              type="button"
              className={styles.close}
              aria-label="关闭长图预览"
              onClick={close}
            >
              <Icon icon="ph:x" />
            </button>
          </div>
          <h3>截图主题</h3>
          <div className={styles.themes}>
            {(['sunrise', 'night'] as const).map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={theme === key}
                onClick={() => setTheme(key)}
              >
                <span
                  style={{ background: themes[key].background }}
                  dangerouslySetInnerHTML={{ __html: landscape(key) }}
                />
                {themes[key].name}
              </button>
            ))}
          </div>
          <h3>截图内容</h3>
          <p>主帖正文与全部附言</p>
          {max > 0 && (
            <>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={include}
                  onChange={(e) => setInclude(e.target.checked)}
                />
                包含回复 <span>共 {post.replyList.length} 条</span>
              </label>
              {include && (
                <div className={styles.range}>
                  <input
                    type="number"
                    aria-label="起始楼层"
                    min={min}
                    max={max}
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                  />
                  至
                  <input
                    type="number"
                    aria-label="结束楼层"
                    min={min}
                    max={max}
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                  />
                  楼
                </div>
              )}
            </>
          )}
          <div className={styles.actions}>
            <p role="status">
              {feedback || (image && `PNG · ${image.width} × ${image.height} px`)}
            </p>
            {!!image?.missing && <p>有 {image.missing} 张正文或回复图片无法加载，已标记位置。</p>}
            <button disabled={!image} type="button" onClick={copy}>
              <Icon icon="ph:copy" />
              复制图片
            </button>
            <button disabled={!image} type="button" onClick={download}>
              <Icon icon="ph:arrow-line-down" />
              下载 PNG
            </button>
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
