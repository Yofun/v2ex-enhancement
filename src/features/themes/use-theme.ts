import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Config } from '@/core/types';

import { isOfficialTheme } from './catalog';
import type { ThemePreset, ThemeSelection } from './schema';
import { normalizeThemeUrl, selectionKey } from './schema';
import { applyTheme, loadTheme, rememberTheme } from './theme';

export interface ThemeController {
  name: string;
  loading: ThemePreset | null;
  error: string;
  select: (preset: ThemePreset, url?: string, refresh?: boolean) => Promise<void>;
}

export function useTheme(
  config: Config,
  setConfig: (patch: Partial<Config>) => void,
): ThemeController {
  const [state, setState] = useState({
    name: '紧凑 A',
    loading: null as ThemePreset | null,
    error: '',
  });
  const operation = useRef(0);
  const applied = useRef('');

  const activate = useCallback(
    async (selection: ThemeSelection, save: boolean, refresh = false) => {
      const request = ++operation.current;
      setState((prev) => ({ ...prev, loading: selection.preset, error: '' }));
      try {
        if (selection.preset === 'github')
          selection = { ...selection, url: normalizeThemeUrl(selection.url) };
        const theme = await loadTheme(selection, refresh);
        if (request !== operation.current) return;
        applyTheme(theme);
        rememberTheme(selection, theme);
        applied.current = selectionKey(selection);
        setState({ name: theme?.name ?? '紧凑 A', loading: null, error: '' });
        if (save)
          setConfig({
            themePreset: selection.preset,
            ...(selection.preset === 'github' ? { githubThemeUrl: selection.url } : {}),
          });
      } catch (error) {
        if (request !== operation.current) return;
        setState((prev) => ({
          ...prev,
          loading: null,
          error: error instanceof Error ? error.message : '主题加载失败，请稍后重试。',
        }));
      }
    },
    [setConfig],
  );

  useEffect(() => {
    const pendingOperations = operation;
    const preset =
      isOfficialTheme(config.themePreset) || config.themePreset === 'github'
        ? config.themePreset
        : 'default';
    const selection: ThemeSelection = { preset, url: config.githubThemeUrl };
    if (applied.current !== selectionKey(selection)) void activate(selection, false);
    return () => {
      pendingOperations.current++;
    };
  }, [config.themePreset, config.githubThemeUrl, activate]);

  const select = useCallback(
    (preset: ThemePreset, url = '', refresh = false) => activate({ preset, url }, true, refresh),
    [activate],
  );
  return useMemo(() => ({ ...state, select }), [state, select]);
}
