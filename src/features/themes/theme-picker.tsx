import { useId, useState } from 'react';

import type { CSSProperties } from 'react';

import { useApp } from '@/app/app-context';
import { Icon } from '@/components/base/icon';

import { isOfficialTheme, officialThemes, officialThemeUrl, THEME_DOCS_URL } from './catalog';
import { normalizeThemeUrl } from './schema';
import styles from './theme-picker.module.scss';

const options = [
  {
    preset: 'default' as const,
    name: '紧凑 A',
    description: '冷白 · 靛蓝 · 波浪',
    background: 'waves',
    preview: ['#f0f3f9', '#ffffff', '#315bce', '#dce3ed'] as const,
  },
  ...(Object.keys(officialThemes) as (keyof typeof officialThemes)[]).map((preset) => ({
    preset,
    ...officialThemes[preset],
  })),
];

export function ThemePicker() {
  const { config, theme } = useApp();
  const [url, setUrl] = useState(config.githubThemeUrl);
  const [showGithub, setShowGithub] = useState(config.themePreset === 'github');
  const inputId = useId();
  const formId = `${inputId}-form`;
  let source: string | undefined;
  if (isOfficialTheme(config.themePreset)) source = officialThemeUrl(config.themePreset);
  else if (config.themePreset === 'github') {
    try {
      source = normalizeThemeUrl(config.githubThemeUrl);
    } catch {
      /* 加载错误由状态区域呈现。 */
    }
  }

  return (
    <section className={styles.picker} aria-label="主题设置">
      <div className={styles.heading}>
        <h2>界面主题</h2>
        <span>当前：{theme.name}</span>
      </div>
      <div className={styles.choices}>
        {options.map(({ preset, name, description, preview, background }) => (
          <button
            key={preset}
            type="button"
            className={styles.choice}
            data-preset={preset}
            aria-pressed={config.themePreset === preset}
            aria-label={`选择 ${name}`}
            onClick={() => {
              setShowGithub(false);
              void theme.select(preset);
            }}
          >
            <span
              className={styles.preview}
              data-background={background}
              aria-hidden="true"
              style={
                {
                  '--preview-bg': preview[0],
                  '--preview-surface': preview[1],
                  '--preview-accent': preview[2],
                  '--preview-border': preview[3],
                } as CSSProperties
              }
            >
              <span className={styles.previewHeader} />
              <span className={styles.previewNav} />
              <span className={styles.previewList}>
                <i />
                <i />
                <i />
              </span>
            </span>
            <span className={styles.label}>
              {name}
              <span className={styles.check} aria-hidden="true">
                {config.themePreset === preset ? '✓' : ''}
              </span>
            </span>
            <span className={styles.description}>{description}</span>
          </button>
        ))}
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.customButton}
          aria-pressed={config.themePreset === 'github'}
          aria-expanded={showGithub}
          aria-controls={formId}
          onClick={() => setShowGithub((value) => !value)}
        >
          <Icon icon="ph:github-logo" />
          自定义主题
        </button>
        {source && (
          <span className={styles.links}>
            <a href={source} target="_blank" rel="noreferrer">
              查看配置
            </a>
            <button
              type="button"
              aria-label="重新下载当前主题"
              disabled={theme.loading !== null}
              onClick={() => void theme.select(config.themePreset, config.githubThemeUrl, true)}
            >
              更新主题
            </button>
          </span>
        )}
      </div>
      <p className={styles.hint}>即时切换，无需刷新。深浅配色跟随 V2EX 夜间模式。</p>
      {showGithub && (
        <form
          id={formId}
          className={styles.importer}
          onSubmit={(e) => {
            e.preventDefault();
            void theme.select('github', url);
          }}
        >
          <label htmlFor={inputId}>GitHub 主题 JSON 链接</label>
          <div className={styles.inputRow}>
            <input
              id={inputId}
              type="url"
              value={url}
              required
              placeholder="https://github.com/用户/仓库/blob/main/theme.json"
              onChange={(e) => setUrl(e.target.value)}
            />
            <button type="submit" disabled={!url.trim() || theme.loading === 'github'}>
              加载并应用
            </button>
          </div>
          <div className={styles.links}>
            <a href={THEME_DOCS_URL} target="_blank" rel="noreferrer">
              主题格式说明 <Icon icon="ph:arrow-square-out" />
            </a>
          </div>
          <p className={styles.hint}>
            首次使用时下载，之后使用本地缓存；支持 GitHub、Raw 和 jsDelivr 链接。
          </p>
        </form>
      )}
      {theme.loading && (
        <p className={styles.feedback} role="status">
          正在加载主题…
        </p>
      )}
      {theme.error && (
        <p className={`${styles.feedback} ${styles.error}`} role="alert">
          {theme.error} 已保留当前主题。
        </p>
      )}
    </section>
  );
}
