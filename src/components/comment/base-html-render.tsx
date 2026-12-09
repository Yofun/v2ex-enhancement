import { useCallback, useEffect, useRef, useState } from 'react';

import type { MouseEvent, ReactNode } from 'react';

import { useApp } from '@/app/app-context';
import { CMD, eventBus } from '@/core/event-bus';
import { useLatest } from '@/hooks/use-latest';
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
  const autoCollapseRef = useLatest(config.contentAutoCollapse);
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

  // 原版只在 html 变化（及挂载）时检查，不跟随 contentAutoCollapse 变化
  useEffect(() => {
    const el = contentRef.current;
    if (!el || !html) return;
    if (!autoCollapseRef.current) return;
    const imgs = Array.from(el.querySelectorAll('img'));
    imgs.forEach((img) => {
      img.removeEventListener('load', checkContentHeight);
      img.addEventListener('load', checkContentHeight);
    });
    checkContentHeight();
    return () => imgs.forEach((img) => img.removeEventListener('load', checkContentHeight));
  }, [html, checkContentHeight, autoCollapseRef]);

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
