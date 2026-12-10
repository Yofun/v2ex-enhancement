import { act, createElement, StrictMode } from 'react';

import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CMD, eventBus } from '@/core/event-bus';

import { Msg } from './msg';
import { MsgModal } from './msg-modal';

// jsdom 没有 Web Animations；模拟浏览器的可暂停时间轴，而非另一套组件计时实现。
class TestAnimation {
  onfinish: (() => void) | null = null;
  remaining = 5000;
  startedAt = 0;
  timer: ReturnType<typeof setTimeout> | undefined;
  cancelled = false;

  play() {
    if (this.timer !== undefined) return;
    this.startedAt = Date.now();
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.remaining = 0;
      this.onfinish?.();
    }, this.remaining);
  }

  pause() {
    if (this.timer === undefined) return;
    this.remaining -= Date.now() - this.startedAt;
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  cancel() {
    this.pause();
    this.cancelled = true;
  }
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let animations: TestAnimation[];
let hidden: boolean;
let animate: ReturnType<typeof vi.fn>;

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const closeButton = () => container.querySelector('button')!;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  hidden = false;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  animations = [];
  animate = vi.fn(() => {
    const animation = new TestAnimation();
    animations.push(animation);
    animation.play();
    return animation;
  });
  vi.stubGlobal('Animation', TestAnimation);
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  eventBus.clear();
  delete (Element.prototype as Partial<Element>).animate;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('toast 生命周期', () => {
  it('进度归零才淡出，5 秒后自动关闭并保留业务文案', () => {
    const onClose = vi.fn();
    act(() => root.render(createElement(Msg, { type: 'success', text: '收藏成功', onClose })));
    expect(container.querySelector('[role="status"]')?.getAttribute('data-message')).toBe(
      '收藏成功',
    );
    expect(animate.mock.calls[0]).toEqual([
      [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
      { duration: 5000, easing: 'linear', fill: 'forwards' },
    ]);
    advance(4999);
    expect(closeButton().disabled).toBe(false);
    advance(1);
    expect(closeButton().disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    advance(160);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('悬停和键盘焦点重叠时，全部解除才继续剩余时间', () => {
    const onClose = vi.fn();
    act(() => root.render(createElement(Msg, { text: '复制成功', onClose })));
    advance(2000);
    act(() => closeButton().dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    act(() => closeButton().focus());
    advance(6000);
    expect(animations[0].remaining).toBe(3000);
    act(() => closeButton().dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
    advance(6000);
    expect(onClose).not.toHaveBeenCalled();
    act(() => closeButton().blur());
    advance(2999);
    expect(closeButton().disabled).toBe(false);
    advance(161);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('页面隐藏暂停，恢复可见时也尊重仍在通知上的焦点', () => {
    const onClose = vi.fn();
    act(() => root.render(createElement(Msg, { onClose })));
    advance(1000);
    hidden = true;
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    advance(10_000);
    act(() => closeButton().focus());
    hidden = false;
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    advance(6000);
    expect(onClose).not.toHaveBeenCalled();
    act(() => closeButton().blur());
    advance(4160);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('父组件重渲染不重置计时，关闭使用最新回调', () => {
    const previous = vi.fn();
    const latest = vi.fn();
    act(() => root.render(createElement(Msg, { onClose: previous })));
    advance(3000);
    act(() => root.render(createElement(Msg, { onClose: latest })));
    advance(2160);
    expect(animate).toHaveBeenCalledOnce();
    expect(previous).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledOnce();
  });

  it('手动关闭只触发一次；提前卸载会取消动画和关闭回调', () => {
    const onClose = vi.fn();
    act(() => root.render(createElement(Msg, { type: 'error', onClose })));
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    act(() => {
      closeButton().click();
      closeButton().click();
    });
    advance(160);
    expect(onClose).toHaveBeenCalledOnce();
    act(() => root.render(null));
    expect(animations[0].cancelled).toBe(true);
    onClose.mockClear();
    act(() => root.render(createElement(Msg, { onClose })));
    act(() => closeButton().click());
    act(() => root.render(null));
    advance(10_000);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('StrictMode 下清理旧动画，多条通知独立关闭且不重置其它通知', () => {
    act(() => root.render(createElement(StrictMode, null, createElement(MsgModal))));
    act(() => eventBus.emit(CMD.SHOW_MSG, { type: 'success', text: '第一条' }));
    advance(2000);
    act(() => eventBus.emit(CMD.SHOW_MSG, { text: '第二条' }));
    expect(container.querySelectorAll('[data-message]')).toHaveLength(2);
    advance(3160);
    expect(container.querySelectorAll('[data-message]')).toHaveLength(1);
    expect(container.textContent).toContain('第二条');
    advance(2000);
    expect(container.querySelectorAll('[data-message]')).toHaveLength(0);
    expect(animations.every((animation) => animation.cancelled)).toBe(true);
  });
});
