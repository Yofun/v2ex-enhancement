import { useEffect, useId, useRef, useState } from 'react';

import { CommentDisplayType } from '@/core/types';
import { clickable } from '@/utils/a11y';

import styles from './base-select.module.scss';
import { Icon } from './icon';

interface BaseSelectProps {
  displayType: CommentDisplayType;
  onUpdateDisplayType?: (value: CommentDisplayType) => void;
}

const isNewOrLike = (type: CommentDisplayType | null | undefined) =>
  type === CommentDisplayType.New || type === CommentDisplayType.Like;

const OPTIONS: { type: CommentDisplayType; label: string }[] = [
  { type: CommentDisplayType.FloorInFloorNoCallUser, label: '楼中楼' },
  { type: CommentDisplayType.FloorInFloor, label: '楼中楼(@)' },
  { type: CommentDisplayType.FloorInFloorNested, label: '冗余楼中楼' },
  { type: CommentDisplayType.OnlyOp, label: '只看楼主' },
  { type: CommentDisplayType.V2exOrigin, label: 'V2原版' },
];

export function BaseSelect({ displayType, onUpdateDisplayType }: BaseSelectProps) {
  const [showChangeDisplayType, setShowChangeDisplayType] = useState(false);
  const [lastDisplayType, setLastDisplayType] = useState<CommentDisplayType | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const optionsId = useId();

  useEffect(() => {
    if (!showChangeDisplayType) return;
    const outside = (event: Event) => {
      if (!event.composedPath().includes(dropdownRef.current!)) {
        setShowChangeDisplayType(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      setShowChangeDisplayType(false);
      triggerRef.current?.focus({ preventScroll: true });
    };
    // 捕获阶段处理，避免帖子内部的 stopPropagation 阻止外部点击收起。
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [showChangeDisplayType]);

  const changeOption = (item: CommentDisplayType) => {
    if (!isNewOrLike(displayType)) {
      setLastDisplayType(displayType);
    }
    onUpdateDisplayType?.(item);
    setShowChangeDisplayType(false);
    if (showChangeDisplayType) triggerRef.current?.focus({ preventScroll: true });
  };

  const clickDisplayType = () => {
    if (isNewOrLike(displayType)) {
      return changeOption(lastDisplayType ?? CommentDisplayType.FloorInFloorNoCallUser);
    }
    setShowChangeDisplayType(!showChangeDisplayType);
  };

  const judge = isNewOrLike(displayType) ? lastDisplayType : displayType;
  const currentDisplayType = OPTIONS.find((o) => o.type === judge)?.label ?? '楼中楼';

  return (
    <div className={styles.displayType}>
      <div
        {...clickable()}
        className={`${styles.type} ${displayType === CommentDisplayType.New ? styles.active : ''}`}
        onClick={() => changeOption(CommentDisplayType.New)}
      >
        最新{' '}
      </div>
      <div
        {...clickable()}
        className={`${styles.type} ${displayType === CommentDisplayType.Like ? styles.active : ''}`}
        onClick={() => changeOption(CommentDisplayType.Like)}
      >
        最热{' '}
      </div>
      <div ref={dropdownRef} style={{ position: 'relative' }}>
        <div
          ref={triggerRef}
          {...clickable('回复显示方式')}
          aria-expanded={showChangeDisplayType}
          aria-controls={showChangeDisplayType ? optionsId : undefined}
          className={`${styles.type} ${!isNewOrLike(displayType) ? styles.active : ''}`}
          onClick={clickDisplayType}
        >
          <span>{currentDisplayType}</span>
          <Icon icon="ph:caret-down" />
        </div>
        {showChangeDisplayType && (
          <div id={optionsId} className={styles.typeList}>
            {OPTIONS.map((o) => (
              <div
                key={o.type}
                {...clickable()}
                className={`${styles.item} ${displayType === o.type ? styles.active : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  changeOption(o.type);
                }}
              >
                {o.label}{' '}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
