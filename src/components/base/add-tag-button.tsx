import { CMD, eventBus } from '@/core/event-bus';

import styles from './add-tag-button.module.scss';
import { Icon } from './icon';

interface AddTagButtonProps {
  username: string;
  /** 调用方用它决定显示时机和定位（如悬停才显示），按钮自己只管外观 */
  className?: string;
  iconOnly?: boolean;
}

export function AddTagButton({ username, className, iconOnly = false }: AddTagButtonProps) {
  return (
    <button
      type="button"
      className={[styles.btn, iconOnly && styles.iconOnly, className].filter(Boolean).join(' ')}
      title="添加标签"
      aria-label={iconOnly ? '添加标签' : undefined}
      disabled={!username}
      onClick={(e) => {
        e.stopPropagation();
        eventBus.emit(CMD.ADD_TAG, username);
      }}
    >
      <Icon icon="ph:plus" />
      {!iconOnly && <span>添加标签</span>}
    </button>
  );
}
