import { useLayoutEffect } from 'react';

import { lockPageScroll } from '@/utils/scroll-lock';

export function usePageScrollLock(active: boolean) {
  useLayoutEffect(() => {
    if (active) return lockPageScroll();
  }, [active]);
}
