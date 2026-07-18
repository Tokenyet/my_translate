export class AsyncQueue {
  private active = 0;
  private pending: Array<() => void> = [];

  constructor(private concurrency: number) {}

  setConcurrency(value: number): void {
    this.concurrency = Math.max(1, value);
    this.drain();
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    await new Promise<void>((resolve) => {
      this.pending.push(resolve);
      this.drain();
    });
    try {
      return await task();
    } finally {
      this.active -= 1;
      this.drain();
    }
  }

  private drain(): void {
    while (this.active < this.concurrency && this.pending.length) {
      this.active += 1;
      this.pending.shift()?.();
    }
  }
}
