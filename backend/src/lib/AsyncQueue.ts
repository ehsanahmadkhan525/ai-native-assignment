/**
 * A tiny concurrency-limited FIFO task queue.
 *
 * `add(task)` schedules an async task and returns a promise that settles with
 * that task's result. At most `concurrency` tasks run at once; any extra tasks
 * wait in line and start as running ones finish. This keeps the server from
 * firing an unbounded number of slow "database" calls simultaneously.
 */
export class AsyncQueue {
  private running = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(private readonly concurrency = 4) {}

  add<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = () => {
        this.running++;
        // Promise.resolve().then(task) runs the task in a microtask, which also
        // safely captures any synchronous throw inside `task`.
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            this.running--;
            this.dequeue();
          });
      };

      if (this.running < this.concurrency) {
        run();
      } else {
        this.waiting.push(run);
      }
    });
  }

  /** Start the next waiting task if we're below the concurrency limit. */
  private dequeue(): void {
    if (this.running < this.concurrency && this.waiting.length > 0) {
      const run = this.waiting.shift();
      run?.();
    }
  }

  /** Number of tasks currently waiting to start. */
  get pending(): number {
    return this.waiting.length;
  }

  /** Number of tasks currently running. */
  get active(): number {
    return this.running;
  }
}
