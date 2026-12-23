// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startActiveClock } from './activeTime.ts';

const wait = (minutes: number) => vi.advanceTimersByTime(minutes * 60_000);
const touch = () => window.dispatchEvent(new Event('pointerdown'));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('active clock', () => {
  it('counts reading between two touches', () => {
    const clock = startActiveClock();
    wait(6);
    touch();
    wait(7);
    expect(clock.minutes()).toBe(13);
    clock.stop();
  });

  it('does not count a page left open during the night', () => {
    const clock = startActiveClock();
    wait(5);
    touch();
    wait(11 * 60);
    expect(clock.minutes()).toBe(15);
    clock.stop();
  });

  it('counts a long video, where the page sees no touch', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    frame.tabIndex = 0;
    const clock = startActiveClock();
    frame.focus();
    window.dispatchEvent(new Event('blur'));
    wait(25);
    expect(clock.minutes()).toBe(25);
    clock.stop();
    frame.remove();
  });
});
