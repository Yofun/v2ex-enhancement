import css from '@/styles/node-sidebar.scss?inline';
import { watchDom } from '@/utils/watch-dom';

type NodeSidebar = HTMLElement & { _shadowRoot?: ShadowRoot };

/** 宿主保留了 _shadowRoot 引用；仅补充样式，保留排序、节点和发帖入口。 */
export function startNodeSidebarTheme(): () => void {
  const styles: HTMLStyleElement[] = [];
  const stop = watchDom((seen) => {
    document.querySelectorAll<NodeSidebar>('#nodes-sidebar node-sidebar').forEach((node) => {
      if (seen.has(node)) return;
      const root = node.shadowRoot ?? node._shadowRoot;
      if (!(root instanceof ShadowRoot)) return;
      const style = document.createElement('style');
      style.textContent = css;
      root.append(style);
      styles.push(style);
      seen.add(node);
    });
  });
  return () => {
    stop();
    styles.forEach((style) => style.remove());
  };
}
