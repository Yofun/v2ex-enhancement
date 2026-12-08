import { useId, useRef, useState } from 'react';

import styles from './add-tag-button.module.scss';
import { Icon } from './icon';
import { TagPopover } from './tag-popover';

interface AddTagButtonProps {
  username: string;
  /** 调用方控制按钮显示时机，气泡跟随这个按钮定位。 */
  className?: string;
  iconOnly?: boolean;
}

export function AddTagButton({ username, className, iconOnly = false }: AddTagButtonProps) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const popoverId = useId();

  const close = (restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) anchorRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className={[styles.btn, iconOnly && styles.iconOnly, className].filter(Boolean).join(' ')}
        title="添加标签"
        aria-label={iconOnly ? '添加标签' : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        disabled={!username}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <Icon icon="ph:plus" />
        {!iconOnly && <span>添加标签</span>}
      </button>
      {open && (
        <TagPopover id={popoverId} username={username} anchorRef={anchorRef} onClose={close} />
      )}
    </>
  );
}
