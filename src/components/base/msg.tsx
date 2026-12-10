import { useCallback, useEffect, useRef, useState } from 'react';

import { Icon } from './icon';
import styles from './msg.module.scss';

interface MsgProps {
  type?: string;
  text?: string;
  onClose?: () => void;
}

const DURATION = 5000;
const LEAVE_DURATION = 160;
const STATUS = {
  success: { title: '操作成功', icon: 'ph:check-circle' },
  error: { title: '操作失败', icon: 'ph:x-circle' },
  warning: { title: '请注意', icon: 'ph:warning' },
  info: { title: '提示', icon: 'ph:info' },
};

export function Msg({ type, text, onClose }: MsgProps) {
  const [leaving, setLeaving] = useState(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const timerRef = useRef(0);
  const leavingRef = useRef(false);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    animationRef.current?.pause();
    setLeaving(true);
    timerRef.current = window.setTimeout(() => onCloseRef.current?.(), LEAVE_DURATION);
  }, []);

  const syncPlayback = useCallback(() => {
    const animation = animationRef.current;
    if (!animation || leavingRef.current) return;
    if (hoveredRef.current || focusedRef.current || document.hidden) animation.pause();
    else animation.play();
  }, []);

  useEffect(() => {
    // 进度动画同时负责计时，暂停和恢复不会让进度条与关闭时间失步。
    const animation = progressRef.current!.animate(
      [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
      { duration: DURATION, easing: 'linear', fill: 'forwards' },
    );
    animationRef.current = animation;
    animation.onfinish = leave;
    hoveredRef.current = rootRef.current!.matches(':hover');
    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncPlayback);
      animation.onfinish = null;
      animation.cancel();
      animationRef.current = null;
      window.clearTimeout(timerRef.current);
    };
  }, [leave, syncPlayback]);

  const kind = type === 'success' || type === 'error' || type === 'warning' ? type : 'info';
  const status = STATUS[kind];

  return (
    <div
      ref={rootRef}
      className={`${styles.msg} ${styles[kind] ?? ''} ${leaving ? styles.leaving : ''}`}
      data-message={text}
      role={kind === 'error' ? 'alert' : 'status'}
      aria-atomic="true"
      onMouseEnter={() => {
        hoveredRef.current = true;
        syncPlayback();
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        syncPlayback();
      }}
      onFocus={() => {
        focusedRef.current = true;
        syncPlayback();
      }}
      onBlur={(event) => {
        focusedRef.current = event.currentTarget.contains(event.relatedTarget);
        syncPlayback();
      }}
    >
      <span className={styles.statusIcon}>
        <Icon icon={status.icon} />
      </span>
      <div className={styles.content}>
        <div className={styles.title}>{status.title}</div>
        {text && <div className={styles.text}>{text}</div>}
      </div>
      <button
        type="button"
        className={styles.close}
        aria-label="关闭通知"
        onClick={leave}
        disabled={leaving}
      >
        <Icon icon="ph:x" />
      </button>
      <div className={styles.progressTrack} aria-hidden="true">
        <div ref={progressRef} className={styles.progress} />
      </div>
    </div>
  );
}
