import { useEffect, useId, useRef, useState } from 'react';

import { useApp } from '@/app/app-context';
import { Icon } from '@/components/base/icon';
import { PopConfirm } from '@/components/base/pop-confirm';
import { CMD, eventBus } from '@/core/event-bus';
import type { Reply } from '@/core/types';

import common from './common.module.scss';
import { Point } from './point';
import styles from './reply-actions.module.scss';

interface ReplyActionsProps {
  comment: Reply;
  type: 'list' | 'top';
  onReply: () => void;
  onHide: () => void;
}

export function ReplyActions({ comment, type, onReply, onHide }: ReplyActionsProps) {
  const { isLogin } = useApp();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!event.composedPath().includes(menuRef.current!)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
    };
  }, [open]);

  return (
    <div className={styles.footer} data-reply-footer>
      <div className={styles.controls}>
        <span className={`ago ${styles.date}`}>{comment.date}</span>
        <span
          className={`${styles.thanks} ${comment.thankCount || comment.isThanked ? styles.hasThanks : ''}`}
          data-reply-rating
          data-thanked={comment.isThanked || undefined}
        >
          <Point
            item={comment}
            apiUrl={`reply/${comment.id}`}
            variant="reply"
            onAddThank={() =>
              eventBus.emit(CMD.CHANGE_COMMENT_THANK, { id: comment.id, type: 'add' })
            }
            onRecallThank={() =>
              eventBus.emit(CMD.CHANGE_COMMENT_THANK, { id: comment.id, type: 'recall' })
            }
          />
        </span>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={common.tool}
          onClick={(e) => {
            e.stopPropagation();
            if (isLogin) onReply();
            else eventBus.emit(CMD.SHOW_MSG, { type: 'warning', text: '请先登录！' });
          }}
        >
          <Icon icon="ph:chat-circle" />
          <span>回复</span>
        </button>
        {(isLogin || type === 'top') && (
          <div
            ref={menuRef}
            className={styles.more}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && open) {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
                triggerRef.current?.focus({ preventScroll: true });
              }
            }}
          >
            <button
              ref={triggerRef}
              type="button"
              className={`${common.tool} ${styles.moreButton}`}
              aria-label="更多回复操作"
              aria-expanded={open}
              aria-controls={open ? menuId : undefined}
              onClick={(e) => {
                e.stopPropagation();
                setOpen((v) => !v);
              }}
            >
              <Icon icon="ph:dots-three" />
            </button>
            <div id={menuId} className={styles.menu} hidden={!open}>
              {type === 'top' && (
                <button
                  type="button"
                  className={common.tool}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    eventBus.emit(CMD.JUMP, comment.floor);
                  }}
                >
                  <Icon icon="ph:arrow-line-down" />
                  跳转到原楼层
                </button>
              )}
              {isLogin && (
                <PopConfirm
                  title="确认隐藏这条回复?"
                  onConfirm={() => {
                    setOpen(false);
                    onHide();
                  }}
                >
                  <div className={common.tool}>
                    <Icon icon="ph:eye-slash" />
                    <span>隐藏</span>
                  </div>
                </PopConfirm>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
