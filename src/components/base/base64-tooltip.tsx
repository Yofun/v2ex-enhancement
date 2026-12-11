import { useEffect, useRef, useState } from 'react';

import { CMD, eventBus } from '@/core/event-bus';

import styles from './base64-tooltip.module.scss';
import { Icon } from './icon';

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

export function Base64Tooltip() {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const showRef = useRef(false);
  const [show, setShowState] = useState(false);
  const [originalText, setOriginalText] = useState('');
  const [decodeText, setDecodeText] = useState('');
  const [style, setStyle] = useState({ left: '-100vw', top: '-100vh' });

  const setShow = (value: boolean) => {
    showRef.current = value;
    setShowState(value);
  };

  useEffect(() => {
    let timer = 0;
    const onShowTooltip = ({ text, e }: { text: string; e: MouseEvent }) => {
      timer = window.setTimeout(() => setShow(true));
      setOriginalText(text);
      setDecodeText('');
      setStyle({ left: e.clientX + 'px', top: e.clientY + 20 + 'px' });
    };
    eventBus.on(CMD.SHOW_TOOLTIP, onShowTooltip);

    const onWindowClick = (e: MouseEvent) => {
      const el = tooltipRef.current;
      if (!el) return;
      if (!el.contains(e.target as Node) && showRef.current) {
        setShow(false);
      }
    };
    window.addEventListener('click', onWindowClick, { capture: true });

    // scroll 不冒泡，用捕获监听以兼容 .post-detail 晚于本组件挂载的情况
    const onScroll = (e: Event) => {
      if (showRef.current && (e.target as Element).classList?.contains('post-detail'))
        setShow(false);
    };
    document.addEventListener('scroll', onScroll, { capture: true });

    return () => {
      window.clearTimeout(timer);
      eventBus.offOne(CMD.SHOW_TOOLTIP, onShowTooltip);
      window.removeEventListener('click', onWindowClick, { capture: true });
      document.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(decodeText);
      eventBus.emit(CMD.SHOW_MSG, { type: 'success', text: '复制成功' });
    } catch {
      eventBus.emit(CMD.SHOW_MSG, { type: 'error', text: '复制失败，请重试或手动复制' });
    }
  };

  const decode = () => {
    try {
      new Blob([base64ToArrayBuffer(originalText)]).text().then((r) => setDecodeText(r));
    } catch {
      eventBus.emit(CMD.SHOW_MSG, { type: 'error', text: 'Base64解码失败！不是标准数据！' });
    }
  };

  return (
    <div
      ref={tooltipRef}
      className={styles.base64Tooltip}
      style={{
        left: `min(${style.left}, calc(100vw - 32rem))`,
        top: style.top,
        display: show ? undefined : 'none',
      }}
    >
      <div className={styles.head}>
        <Icon icon="ph:translate" />
        <span>Base64 解码</span>
        {decodeText && (
          <button
            type="button"
            className={styles.copy}
            aria-label="复制解码内容"
            title="复制解码内容"
            onClick={copy}
          >
            <Icon icon="ph:copy" />
          </button>
        )}
      </div>
      {!decodeText ? (
        <>
          <div className={styles.source} onClick={decode}>
            {originalText}
          </div>
          <div className={styles.hint} onClick={decode}>
            点击解码
          </div>
        </>
      ) : (
        <div className={styles.result}>{decodeText}</div>
      )}
    </div>
  );
}
