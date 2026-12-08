let locks = 0;
let restore: (() => void) | undefined;

/** 每个弹层持有自己的锁，最后一个弹层退出时才恢复宿主页面的原始样式。 */
export function lockPageScroll(): () => void {
  if (locks === 0) {
    const root = document.documentElement;
    const body = document.body;
    const saved = [
      [root, 'overflow'],
      [body, 'overflow'],
      [body, 'padding-right'],
    ] as const;
    const previous = saved.map(([el, key]) => ({
      el,
      key,
      value: el.style.getPropertyValue(key),
      priority: el.style.getPropertyPriority(key),
    }));
    const gutter = Math.max(0, window.innerWidth - root.clientWidth);
    const stableGutter = getComputedStyle(root).scrollbarGutter.includes('stable');
    const padding = parseFloat(getComputedStyle(body).paddingRight) || 0;

    root.style.setProperty('overflow', 'hidden', 'important');
    body.style.setProperty('overflow', 'hidden', 'important');
    if (gutter && !stableGutter) {
      body.style.setProperty('padding-right', `${padding + gutter}px`, 'important');
    }
    restore = () => {
      previous.forEach(({ el, key, value, priority }) => {
        if (value) el.style.setProperty(key, value, priority);
        else el.style.removeProperty(key);
      });
    };
  }
  locks++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0) {
      restore?.();
      restore = undefined;
    }
  };
}
