import { useEffect, useMemo, useRef, useState } from 'react';

import type { NotificationPage } from '@/app/notifications';
import { useFade } from '@/hooks/use-fade';
import { useModalFocus } from '@/hooks/use-modal-focus';
import { usePageScrollLock } from '@/hooks/use-page-scroll-lock';
import { groupNotices, type Notice } from '@/parsers/notifications';

import { BaseLoading } from './base-loading';
import { Icon } from './icon';
import baseModal from './modal.module.scss';
import styles from './notification-modal.module.scss';

type FilterType = 'all' | 'reply' | 'thanks' | 'favorite';

interface NotificationModalProps extends NoticeActions {
  modelValue?: boolean;
  page?: NotificationPage;
  loading?: boolean;
  onUpdateModelValue?: (value: boolean) => void;
}

const FILTERS: { type: FilterType; label: string }[] = [
  { type: 'all', label: '全部' },
  { type: 'reply', label: '回复' },
  { type: 'thanks', label: '感谢' },
  { type: 'favorite', label: '收藏' },
];

interface NoticeActions {
  deleting?: boolean;
  onDelete: (item: Notice) => void;
}

function Author({ item }: { item: Notice }) {
  return (
    <a className={styles.author} href={item.profile}>
      {item.author}
    </a>
  );
}

function Avatar({ item }: { item: Notice }) {
  return item.avatar ? (
    <img className={styles.avatar} src={item.avatar} alt="" />
  ) : (
    <span className={styles.avatar} aria-hidden="true">
      {item.author.slice(0, 1)}
    </span>
  );
}

const icons = { thanks: 'ph:heart', reply: 'ph:chat-text', favorite: 'ph:star', other: 'ph:bell' };

function NoticeRow({ group, deleting, onDelete }: NoticeActions & { group: Notice[] }) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const first = group[0];
  const multiple = group.length > 1;
  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    trigger.current = event.currentTarget;
    setOpen(!open);
  };

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!event.composedPath().includes(header.current!)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.stopPropagation();
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);

  return (
    <article className={styles.notice}>
      <div ref={header}>
        <div className={styles.meta}>
          {first.fallback ? (
            <div className={styles.original} dangerouslySetInnerHTML={{ __html: first.fallback }} />
          ) : (
            <>
              <span className={styles.avatars}>
                {group.slice(0, 3).map((item) => (
                  <Avatar key={item.id} item={item} />
                ))}
              </span>
              <Author item={first} />
              {multiple && (
                <button
                  type="button"
                  aria-expanded={open}
                  className={styles.people}
                  onClick={toggle}
                >
                  等 {group.length} 人<Icon icon={open ? 'ph:caret-up' : 'ph:caret-down'} />
                </button>
              )}
              <span className={styles.action}>
                {first.kind === 'mention' ? (
                  <span aria-hidden="true">@</span>
                ) : (
                  <Icon icon={icons[first.kind]} className={styles[first.kind]} />
                )}
                {first.action}
              </span>
              <time>{first.date}</time>
            </>
          )}
          {(multiple || first.deletion) && (
            <button
              type="button"
              aria-expanded={open}
              className={styles.more}
              aria-label="更多操作"
              onClick={toggle}
            >
              <Icon icon="ph:dots-three" />
            </button>
          )}
        </div>
        {open && (
          <div className={multiple ? styles.members : styles.menu}>
            {group.map((item) => (
              <div key={item.id} className={styles.person}>
                {multiple && (
                  <>
                    <Avatar item={item} />
                    <Author item={item} />
                    <time>{item.date}</time>
                  </>
                )}
                {item.deletion && (
                  <button
                    type="button"
                    disabled={deleting}
                    aria-label={`删除 ${item.author} 的提醒`}
                    onClick={() => {
                      setOpen(false);
                      trigger.current?.focus({ preventScroll: true });
                      onDelete(item);
                    }}
                  >
                    <Icon icon="ph:trash" />
                    删除{!multiple && '提醒'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {!first.fallback && first.title && (
        <a className={styles.topic} href={first.href}>
          {first.title}
          <Icon icon="ph:arrow-square-out" />
        </a>
      )}
      {first.payload && (
        <div className={`${styles.quote} payload`}>
          {first.kind === 'thanks' && <span className={styles.own}>我的回复</span>}
          <span dangerouslySetInnerHTML={{ __html: first.payload }} />
        </div>
      )}
    </article>
  );
}

export function NotificationModal({
  modelValue,
  page,
  onDelete,
  deleting,
  loading,
  onUpdateModelValue,
}: NotificationModalProps) {
  const [index, setIndex] = useState<FilterType>('all');
  const dialogRef = useRef<HTMLDivElement>(null);
  const notifyWrapRef = useRef<HTMLDivElement>(null);
  const { mounted, className: fade } = useFade(!!modelValue);
  usePageScrollLock(mounted);

  const groups = useMemo(() => groupNotices(page?.list ?? []), [page]);
  const visible = groups.filter(
    ([item]) =>
      index === 'all' || item.kind === index || (index === 'reply' && item.kind === 'mention'),
  );
  useEffect(() => {
    if (notifyWrapRef.current) notifyWrapRef.current.scrollTop = 0;
  }, [index, loading]);
  const close = () => onUpdateModelValue?.(false);
  useModalFocus(dialogRef, !!modelValue, close);

  if (!mounted) return null;

  return (
    <div className={`${styles.notificationModal} ${baseModal.modal} ${fade}`}>
      <div
        className={baseModal.mask}
        onClick={(e) => {
          e.stopPropagation();
          close();
        }}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={styles.modalRoot}
        role="dialog"
        aria-modal="true"
        aria-label="系统提醒"
      >
        <div className={styles.modalHeader}>
          <h2 className={styles.title}>
            <Icon icon="ph:bell" />
            系统提醒
          </h2>
          <button type="button" className={styles.close} aria-label="关闭系统提醒" onClick={close}>
            <Icon icon="ph:x" />
          </button>
        </div>
        <div className={styles.modalBody}>
          <div className={styles.filter} role="tablist" aria-label="提醒类型">
            {FILTERS.map((f) => (
              <button
                type="button"
                role="tab"
                aria-selected={index === f.type}
                aria-controls="v2n-notifications"
                key={f.type}
                className={index === f.type ? styles.active : undefined}
                onClick={() => setIndex(f.type)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className={styles.listWrap}>
            <div ref={notifyWrapRef} className={styles.notifyWrap}>
              <div
                id="v2n-notifications"
                role="tabpanel"
                aria-label={FILTERS.find((f) => f.type === index)?.label}
                aria-busy={!!loading}
              >
                {visible.map((group) => (
                  <NoticeRow
                    key={group[0].id}
                    group={group}
                    deleting={deleting || loading}
                    onDelete={onDelete}
                  />
                ))}
              </div>
              {!loading && !visible.length && (
                <div className={styles.empty} role="status">
                  <Icon icon="ph:bell" />
                  <span>{index === 'all' ? '暂无提醒' : '暂无这类提醒'}</span>
                </div>
              )}
            </div>
            {loading && (
              <div className={styles.loadingWrap}>
                <BaseLoading />
              </div>
            )}
          </div>
          <div className={styles.footer}>
            <div className={styles.pages} dangerouslySetInnerHTML={{ __html: page?.pages ?? '' }} />
            <div className={styles.total}>
              共 <strong>{page?.total || 0}</strong> 条提醒
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
