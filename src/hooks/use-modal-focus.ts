import { useLayoutEffect } from 'react';

import type { RefObject } from 'react';

import { useLatest } from './use-latest';

/** 自定义弹框的焦点进入、Tab 循环、Escape 和关闭后的焦点恢复。 */
export function useModalFocus(ref: RefObject<HTMLElement>, open: boolean, onClose: () => void) {
  const close = useLatest(onClose);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const controls = () =>
      [...dialog.querySelectorAll<HTMLElement>('button, input, a[href], [tabindex]')].filter(
        (el) => !el.matches(':disabled, [tabindex="-1"]') && el.getClientRects().length > 0,
      );
    (dialog.querySelector<HTMLElement>('[data-modal-autofocus]') ?? controls()[0] ?? dialog).focus({
      preventScroll: true,
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close.current();
      }
      if (event.key !== 'Tab') return;
      const items = controls();
      const first = items[0] ?? dialog;
      const last = items.at(-1) ?? dialog;
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === dialog)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === dialog)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener('keydown', onKeyDown);
    return () => {
      dialog.removeEventListener('keydown', onKeyDown);
      // React 在提交阶段会恢复之前的输入框焦点；提交完成后再归还给触发按钮。
      queueMicrotask(() => {
        if (opener?.isConnected) opener.focus({ preventScroll: true });
      });
    };
  }, [open, ref, close]);
}
