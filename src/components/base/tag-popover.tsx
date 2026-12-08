import { useId, useLayoutEffect, useRef, useState } from 'react';

import type { CSSProperties, RefObject } from 'react';
import { createPortal } from 'react-dom';

import { useApp } from '@/app/app-context';
import { useLatest } from '@/hooks/use-latest';
import { parse } from '@/parsers';

import { Icon } from './icon';
import styles from './tag-popover.module.scss';

interface TagPopoverProps {
  id: string;
  username: string;
  anchorRef: RefObject<HTMLButtonElement>;
  onClose: (restoreFocus?: boolean) => void;
}

export function TagPopover({ id, username, anchorRef, onClose }: TagPopoverProps) {
  const { tags, setTags } = useApp();
  const [tag, setTag] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0, arrow: 20, above: false });
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef(true);
  const close = useLatest((restoreFocus = true) => {
    if (!saving) onClose(restoreFocus);
  });
  const uid = useId();
  const inputId = `${uid}-tag`;
  const errorId = `${uid}-error`;
  const existing = tags[username] ?? [];

  useLayoutEffect(() => {
    activeRef.current = true;
    const dialog = dialogRef.current!;
    const anchor = anchorRef.current!;
    const place = () => {
      if (!anchor.isConnected || !anchor.getClientRects().length) {
        close.current(false);
        return;
      }
      const rect = anchor.getBoundingClientRect();
      const { width, height } = dialog.getBoundingClientRect();
      const inset = 12;
      const gap = 8;
      const above =
        rect.bottom + gap + height > window.innerHeight - inset &&
        rect.top > window.innerHeight - rect.bottom;
      const left = Math.max(inset, Math.min(rect.left - 12, window.innerWidth - width - inset));
      const top = Math.max(
        inset,
        Math.min(
          above ? rect.top - gap - height : rect.bottom + gap,
          window.innerHeight - height - inset,
        ),
      );
      setPosition({
        left,
        top,
        above,
        arrow: Math.max(16, Math.min(rect.left + rect.width / 2 - left, width - 16)),
      });
    };
    const outside = (event: Event) => {
      const target = event.target as Node;
      if (!dialog.contains(target) && !anchor.contains(target)) close.current(false);
    };
    // 滚动时收起，避免气泡悬在已经离开视口的作者旁；内部长标签列表仍可滚动。
    const scroll = (event: Event) => {
      if (!dialog.contains(event.target as Node)) close.current(false);
    };
    place();
    inputRef.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    observer.observe(dialog);
    observer.observe(anchor);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('scroll', scroll, true);
    return () => {
      activeRef.current = false;
      observer.disconnect();
      window.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('scroll', scroll, true);
    };
  }, [anchorRef, close]);

  async function addTag() {
    if (saving) return;
    const value = tag.trim();
    if (!value || existing.includes(value)) {
      setError(value ? '标签已存在' : '请输入标签');
      inputRef.current?.focus({ preventScroll: true });
      return;
    }
    const next = { ...tags, [username]: [...existing, value] };
    setSaving(true);
    const ok = await parse.saveTags(next).catch(() => false);
    if (ok) setTags(next);
    if (!activeRef.current) return;
    setSaving(false);
    if (ok) onClose();
    else setError('保存失败，请稍后重试');
  }

  return createPortal(
    <div
      id={id}
      ref={dialogRef}
      className={styles.popover}
      role="dialog"
      aria-label="添加标签"
      aria-modal="false"
      aria-busy={saving}
      data-placement={position.above ? 'top' : 'bottom'}
      style={
        {
          left: position.left,
          top: position.top,
          '--arrow-left': `${position.arrow}px`,
        } as CSSProperties
      }
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          close.current();
        }
        // 非模态气泡不循环困住焦点，Tab 离开表单后即可继续浏览页面。
        if (e.key === 'Tab' && !saving) {
          const controls = [
            ...dialogRef.current!.querySelectorAll<HTMLElement>(
              'button:not(:disabled), input:not(:disabled)',
            ),
          ];
          if (
            (e.shiftKey && e.target === controls[0]) ||
            (!e.shiftKey && e.target === controls.at(-1))
          ) {
            e.preventDefault();
            onClose();
          }
        }
      }}
    >
      <form
        className={styles.surface}
        onSubmit={(e) => {
          e.preventDefault();
          void addTag();
        }}
      >
        <div className={styles.header}>
          <span className={styles.title}>
            <Icon icon="ph:tag" />
            添加标签
          </span>
          <span className={styles.username} title={username}>
            {username}
          </span>
          <button
            type="button"
            className={styles.close}
            aria-label="关闭添加标签"
            disabled={saving}
            onClick={() => onClose()}
          >
            <Icon icon="ph:x" />
          </button>
        </div>
        <label className={styles.srOnly} htmlFor={inputId}>
          标签
        </label>
        <input
          type="text"
          ref={inputRef}
          id={inputId}
          className={styles.input}
          placeholder="输入标签名称"
          autoComplete="off"
          aria-required="true"
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          disabled={saving}
          value={tag}
          onChange={(e) => {
            setTag(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              if (!e.nativeEvent.isComposing) void addTag();
            }
          }}
        />
        {error && (
          <div id={errorId} className={styles.error} role="alert">
            {error}
          </div>
        )}
        {existing.length > 0 && (
          <div className={styles.existing}>
            <span>已有</span>
            <div className={styles.chips}>
              {existing.map((value) => (
                <span key={value} className={styles.chip}>
                  {value}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className={styles.footer}>
          <span className={styles.hint}>Enter 保存 · Esc 关闭</span>
          <button type="submit" className={styles.submit} disabled={saving}>
            {saving ? '保存中…' : '添加'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
