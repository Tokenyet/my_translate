import { describe, expect, it } from 'vitest';
import { AsyncQueue } from '../src/shared/queue';

describe('AsyncQueue', () => {
  it('never exceeds the configured concurrency', async () => {
    const queue = new AsyncQueue(2);
    let active = 0;
    let peak = 0;
    const tasks = Array.from({ length: 6 }, (_, index) => queue.run(async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return index;
    }));
    await expect(Promise.all(tasks)).resolves.toEqual([0, 1, 2, 3, 4, 5]);
    expect(peak).toBe(2);
  });
});
