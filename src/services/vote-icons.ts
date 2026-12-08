import { iconsData } from '@/components/base/icons-data';
import { watchDom } from '@/utils/watch-dom';

/** V2EX 投票后会替换 a 的 innerHTML；只更新其中的图标，保留回调、状态和数字。 */
export function enhanceVoteIcons(root: ParentNode = document): void {
  root
    .querySelectorAll<HTMLElement>('.votes .fa-chevron-up, .votes .fa-chevron-down')
    .forEach((el) => {
      if (el.querySelector('svg')) return;
      const down = el.classList.contains('fa-chevron-down');
      const icon = iconsData[down ? 'ph:thumbs-down' : 'ph:thumbs-up'];
      if (!icon) return;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', `0 0 ${icon.width} ${icon.height}`);
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = icon.body;
      el.classList.add('v2n-vote-icon');
      el.append(svg);
    });
}

export function startVoteIcons(): () => void {
  return watchDom(() => enhanceVoteIcons());
}
