import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { downloadZip } from 'client-zip';
import { createPortal } from 'react-dom';

import { useApp } from '@/app/app-context';
import { Icon } from '@/components/base/icon';
import type { Post } from '@/core/types';
import { usePageScrollLock } from '@/hooks/use-page-scroll-lock';

import styles from './export-dialog.module.scss';
import { renderPoster } from './render';
import { type ExportTheme, landscape, themes } from './themes';

type ImageFile = Awaited<ReturnType<typeof renderPoster>>['files'][number] & { url: string };
const modes = { post: '仅主帖', all: '全部评论', range: '指定楼层' } as const;

function saveAs(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}

export function ExportDialog({ post, close }: { post: Post; close: () => void }) {
  const {
    config: { fontSizes },
  } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState<ExportTheme>('sunrise');
  const [mode, setMode] = useState<keyof typeof modes>('post');
  const [page, setPage] = useState(0);
  const [packing, setPacking] = useState(false);
  const min = post.replyList[0]?.floor ?? 1;
  const max = post.replyList.at(-1)?.floor ?? 0;
  const [from, setFrom] = useState(String(min));
  const [to, setTo] = useState(String(Math.min(min + 9, max)));
  const request = useMemo(
    () => ({
      post,
      theme,
      fontSizes,
      range:
        mode === 'post'
          ? undefined
          : mode === 'all'
            ? { from: min, to: max }
            : { from: Number(from), to: Number(to) },
    }),
    [post, theme, mode, min, max, from, to, fontSizes],
  );
  const [result, setResult] = useState<{
    request: typeof request;
    images?: ImageFile[];
    missing?: number;
    error?: string;
  }>();
  const [message, setMessage] = useState<{ image: ImageFile; text: string }>();
  const images = result?.request === request ? result.images : undefined;
  const image = images?.[page];
  const total = images?.length ?? 0;
  const multiple = total > 1;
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
    let images: ImageFile[] = [];
    const timer = window.setTimeout(async () => {
      try {
        const { files, missing } = await renderPoster(
          request.post,
          request.theme,
          request.range,
          controller.signal,
          request.fontSizes,
        );
        if (controller.signal.aborted) return;
        images = files.map((file) => ({ ...file, url: URL.createObjectURL(file.blob) }));
        setPage(0);
        setMessage(undefined);
        setResult({ request, images, missing });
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
      images.forEach(({ url }) => URL.revokeObjectURL(url));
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

  const name = `V2EX-${post.id}-${themes[theme].name}`;
  const pngName = (index: number) =>
    multiple
      ? `${name}-${String(index + 1).padStart(String(total).length, '0')}.png`
      : `${name}.png`;
  const downloadAll = async () => {
    if (!images || !image) return;
    setPacking(true);
    try {
      const zip = await downloadZip(
        images.map(({ blob }, index) => ({ name: pngName(index), input: blob })),
      ).blob();
      const url = URL.createObjectURL(zip);
      saveAs(url, name + '.zip');
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setMessage({ image, text: '打包失败，请逐张下载。' });
    } finally {
      setPacking(false);
    }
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
        <div key={page} className={styles.preview} tabIndex={0} aria-label="长图预览">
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
          <div role="radiogroup" aria-label="截图内容" className={styles.modes}>
            {(['post', 'all', 'range'] as const).map((key) => (
              <label key={key} className={styles.check}>
                <input
                  type="radio"
                  name="export-content"
                  value={key}
                  checked={mode === key}
                  disabled={(key !== 'post' && !max) || (key === 'all' && post.incompleteReplies)}
                  onChange={() => setMode(key)}
                />
                {modes[key]}
                {key === 'post' && <span>含全部附言</span>}
                {key === 'all' && (
                  <span>
                    {post.incompleteReplies ? '已加载' : '共'} {post.replyList.length} 条
                  </span>
                )}
              </label>
            ))}
          </div>
          {post.incompleteReplies && <p>部分评论未加载，请刷新帖子后再导出全部评论。</p>}
          {mode === 'range' && (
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
          {multiple && (
            <div className={styles.pager}>
              <button
                type="button"
                aria-label="上一张"
                disabled={!page}
                onClick={() => setPage(page - 1)}
              >
                <Icon icon="ph:caret-left" />
              </button>
              <span aria-live="polite">
                第 {page + 1} / {total} 张
              </span>
              <button
                type="button"
                aria-label="下一张"
                disabled={page === total - 1}
                onClick={() => setPage(page + 1)}
              >
                <Icon icon="ph:caret-right" />
              </button>
            </div>
          )}
          <div className={styles.actions}>
            <p role="status">
              {feedback || (image && `PNG · ${image.width} × ${image.height} px`)}
            </p>
            {!!images && !!result?.missing && (
              <p>有 {result.missing} 张正文或回复图片无法加载，已标记位置。</p>
            )}
            {multiple && (
              <button type="button" disabled={packing} onClick={downloadAll}>
                <Icon icon="ph:arrow-line-down" />
                {packing ? '正在打包…' : '下载全部 ZIP'}
              </button>
            )}
            <button disabled={!image} type="button" onClick={copy}>
              <Icon icon="ph:copy" />
              {multiple ? '复制当前图片' : '复制图片'}
            </button>
            <button
              disabled={!image}
              type="button"
              onClick={() => image && saveAs(image.url, pngName(page))}
            >
              <Icon icon="ph:arrow-line-down" />
              {multiple ? '下载当前 PNG' : '下载 PNG'}
            </button>
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
