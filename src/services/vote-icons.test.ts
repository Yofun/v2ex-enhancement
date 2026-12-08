import { beforeEach, describe, expect, it } from 'vitest';

import { enhanceVoteIcons } from './vote-icons';

describe('投票图标', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div class="votes"><a class="vote" onclick="upVoteTopic(42)"><li class="fa fa-chevron-up"></li> 12</a><a class="vote"><li class="fa fa-chevron-down"></li> 3</a></div>';
  });

  it('保留原生投票回调和计数，重复处理不会叠加图标', () => {
    const up = document.querySelector('a')!;
    enhanceVoteIcons();
    enhanceVoteIcons();
    expect(document.querySelectorAll('svg')).toHaveLength(2);
    expect(up.textContent?.trim()).toBe('12');
    expect(up.getAttribute('onclick')).toBe('upVoteTopic(42)');
    expect(document.querySelector('.fa-chevron-up svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('投票后站点替换图标和数字，仍恢复赞踩图标并保留新计数', () => {
    enhanceVoteIcons();
    const up = document.querySelector('a')!;
    up.innerHTML = '<li class="fa fa-chevron-up"></li> 13';
    enhanceVoteIcons();
    expect(up.querySelectorAll('svg')).toHaveLength(1);
    expect(up.textContent?.trim()).toBe('13');
  });
});
