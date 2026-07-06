type Release = () => void;

/**
 * Simple async mutex for serializing critical sections in the in-memory store.
 */
export class Mutex {
  private locked = false;
  private waitQueue: Array<() => void> = [];

  private async acquire(): Promise<Release> {
    if (!this.locked) {
      this.locked = true;
      return () => this.release();
    }

    await new Promise<void>((resolve) => {
      this.waitQueue.push(resolve);
    });
    this.locked = true;
    return () => this.release();
  }

  private release(): void {
    const next = this.waitQueue.shift();
    if (next) {
      next();
      return;
    }
    this.locked = false;
  }

  async runExclusive<T>(fn: () => T | Promise<T>): Promise<T> {
    const release = await this.acquire();
    try {
      return await fn();
    } finally {
      release();
    }
  }
}
