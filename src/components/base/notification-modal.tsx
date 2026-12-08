import { useEffect, useRef, useState } from 'react';

import { useFade } from '@/hooks/use-fade';
import { useModalFocus } from '@/hooks/use-modal-focus';
import { usePageScrollLock } from '@/hooks/use-page-scroll-lock';

import { BaseLoading } from './base-loading';
import { Icon } from './icon';
import baseModal from './modal.module.scss';
import styles from './notification-modal.module.scss';

type FilterType = 'all' | 'reply' | 'star' | 'collect';

interface NotificationModalProps {
  modelValue?: boolean;
  /** 提醒列表 HTML（V2EX 原生 .cell 节点） */
  list?: string;
  total?: number | string;
  /** 分页 HTML */
  pages?: string;
  loading?: boolean;
  onUpdateModelValue?: (value: boolean) => void;
}

const FILTERS: { type: FilterType; label: string }[] = [
  { type: 'all', label: '全部' },
  { type: 'reply', label: '回复' },
  { type: 'star', label: '感谢' },
  { type: 'collect', label: '收藏' },
];

export function NotificationModal({
  modelValue,
  list,
  total,
  pages,
  loading,
  onUpdateModelValue,
}: NotificationModalProps) {
  const [index, setIndex] = useState<FilterType>('all');
  const dialogRef = useRef<HTMLDivElement>(null);
  const notifyWrapRef = useRef<HTMLDivElement>(null);
  const { mounted, className: fade } = useFade(!!modelValue);
  usePageScrollLock(mounted);

  // 对应原 watch（非 immediate）：筛选或列表变化时回到顶部
  const scrollWatchReady = useRef(false);
  useEffect(() => {
    if (!scrollWatchReady.current) {
      scrollWatchReady.current = true;
      return;
    }
    if (notifyWrapRef.current) notifyWrapRef.current.scrollTop = 0;
  }, [index, list]);

  const modelWatchReady = useRef(false);
  useEffect(() => {
    if (!modelWatchReady.current) {
      modelWatchReady.current = true;
      return;
    }
    if (!modelValue) {
      if (notifyWrapRef.current) notifyWrapRef.current.scrollTop = 0;
    }
  }, [modelValue]);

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
                aria-controls="notifications"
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
                id="notifications"
                className={styles[index]}
                role="tabpanel"
                aria-label={FILTERS.find((f) => f.type === index)?.label}
                aria-busy={!!loading}
                dangerouslySetInnerHTML={{ __html: list ?? '' }}
              />
              {!loading && (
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
            <div className={styles.pages} dangerouslySetInnerHTML={{ __html: pages ?? '' }} />
            <div className={styles.total}>
              <span>总共收到提醒</span>
              {total || 0}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
