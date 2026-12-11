/** 长侧栏先自然滚动，底部露出后吸附；短侧栏停在顶栏下方。 */
export function startSidebarScroll(rightbar: HTMLElement): () => void {
  const property = '--v2n-rightbar-top';
  const previous = rightbar.style.getPropertyValue(property);
  const priority = rightbar.style.getPropertyPriority(property);
  const update = () => {
    const height = rightbar.getBoundingClientRect().height;
    const top = Math.min(80, window.innerHeight - height - 16);
    const value = `${top}px`;
    if (rightbar.style.getPropertyValue(property) !== value)
      rightbar.style.setProperty(property, value);
  };
  // 只在高度或视口变化时更新边界；滚动过程交给 CSS sticky。
  const observer = new ResizeObserver(update);
  observer.observe(rightbar);
  window.addEventListener('resize', update);
  update();
  return () => {
    observer.disconnect();
    window.removeEventListener('resize', update);
    if (previous) rightbar.style.setProperty(property, previous, priority);
    else rightbar.style.removeProperty(property);
  };
}
