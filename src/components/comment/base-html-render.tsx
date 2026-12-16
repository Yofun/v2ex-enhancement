import { useCallback, useEffect, useRef, useState } from 'react';

import type { MouseEvent, ReactNode } from 'react';

import { useApp } from '@/app/app-context';
import { CMD, eventBus } from '@/core/event-bus';
import { clickable } from '@/utils/a11y';

import styles from './base-html-render.module.scss';

const checkHeight = 900;

interface BaseHtmlRenderProps {
  html?: string;
  /** 对应原版透传到根节点的 class */
  className?: string;
  prefix?: ReactNode;
}

export function BaseHtmlRender({ html, className, prefix }: BaseHtmlRenderProps) {
  const { config } = useApp();
  const contentRef = useRef<HTMLDivElement>(null);
  const [mask, setMask] = useState(false);
  const handOpenRef = useRef(false);
  const [prevAutoCollapse, setPrevAutoCollapse] = useState(config.contentAutoCollapse);
  if (prevAutoCollapse !== config.contentAutoCollapse) {
    setPrevAutoCollapse(config.contentAutoCollapse);
    if (!config.contentAutoCollapse) setMask(false);
  }

  const mouseup = (e: MouseEvent) => {
    if (!config.base64) return;
    const selectionText = window.getSelection()?.toString();
    if (selectionText) {
      const r = selectionText.match(/([A-Za-z0-9+/=]+)/g);
      if (r) {
        if (r[0].length < 4) return;
        eventBus.emit(CMD.SHOW_TOOLTIP, { text: r[0], e: e.nativeEvent });
      }
    }
  };

  const checkContentHeight = useCallback(() => {
    if (handOpenRef.current) return;
    const el = contentRef.current;
    if (!el) return;
    setMask(el.getBoundingClientRect().height >= checkHeight);
  }, []);

  // 字号、容器宽度或图片加载都可能改变正文高度，观察未裁剪的内容层。
  useEffect(() => {
    const el = contentRef.current;
    if (!el || !html || !config.contentAutoCollapse) return;
    const observer = new ResizeObserver(checkContentHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [html, checkContentHeight, config.contentAutoCollapse]);

  const expandAll = () => {
    handOpenRef.current = true;
    setMask(false);
  };

  if (!html && !prefix) return null;

  return (
    <div className={[styles.htmlWrapper, className].filter(Boolean).join(' ')}>
      <div className={mask ? styles.mask : undefined}>
        <div ref={contentRef} onMouseUp={mouseup}>
          {prefix}
          <div
            className={prefix ? styles.prefixedContent : undefined}
            dangerouslySetInnerHTML={{ __html: html ?? '' }}
          />
        </div>
      </div>
      {mask && (
        <div className={styles.expand} onClick={expandAll} {...clickable()}>
          展开
        </div>
      )}
    </div>
  );
}
