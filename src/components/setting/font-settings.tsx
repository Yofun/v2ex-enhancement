import { useState } from 'react';

import { useApp } from '@/app/app-context';
import { type FontField, fontFields, fontSize } from '@/core/font-sizes';

import styles from './font-settings.module.scss';

const groups = [
  { label: '网页', fields: ['list', 'title', 'body', 'reply', 'editor'] },
  { label: '导出长图', fields: ['posterTitle', 'posterBody', 'posterReply'] },
] as const;

export function FontSettings() {
  const { config, setConfig } = useApp();
  const [group, setGroup] = useState(0);
  const fields: readonly FontField[] = groups[group].fields;
  const sizes = config.fontSizes;
  const reset = () =>
    setConfig((prev) => {
      const fontSizes = { ...prev.fontSizes };
      for (const key of fields) fontSizes[key] = fontFields[key].initial;
      return { ...prev, fontSizes };
    });
  return (
    <section className={styles.section} aria-label="字号设置">
      <div className={styles.heading}>
        <strong>字号设置</strong>
        <div className={styles.tabs}>
          {groups.map(({ label }, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={group === i}
              onClick={() => setGroup(i)}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.reset}
          onClick={reset}
          disabled={fields.every((key) => fontSize(sizes, key) === fontFields[key].initial)}
        >
          恢复默认
        </button>
      </div>
      {fields.map((key) => {
        const { label, min, max } = fontFields[key];
        const size = fontSize(sizes, key);
        const change = (value: number) =>
          setConfig((prev) => ({
            ...prev,
            fontSizes: { ...prev.fontSizes, [key]: value },
          }));
        return (
          <div className={styles.row} key={key}>
            <span style={{ fontSize: size }}>{label}</span>
            <div className={styles.stepper}>
              <button
                type="button"
                aria-label={'减小' + label + '字号'}
                disabled={size <= min}
                onClick={() => change(size - 1)}
              >
                −
              </button>
              <output aria-label={label + '字号'}>{size} px</output>
              <button
                type="button"
                aria-label={'增大' + label + '字号'}
                disabled={size >= max}
                onClick={() => change(size + 1)}
              >
                +
              </button>
            </div>
          </div>
        );
      })}
      <p>
        {group === 0
          ? '左侧文字实时预览，详情页和弹框共用网页字号。'
          : '长图使用独立字号，调整后会按内容高度重新分页。'}
      </p>
    </section>
  );
}
