export class TtsSingleFlight<T> {
  private readonly tasks = new Map<number, Promise<T>>();

  run(index: number, factory: () => Promise<T>): Promise<T> {
    const existing = this.tasks.get(index);
    if (existing) return existing;

    let work: Promise<T>;
    try {
      work = Promise.resolve(factory());
    } catch (error) {
      work = Promise.reject(error);
    }
    let tracked: Promise<T>;
    tracked = work.finally(() => {
      if (this.tasks.get(index) === tracked) {
        this.tasks.delete(index);
      }
    });
    this.tasks.set(index, tracked);
    return tracked;
  }

  get(index: number): Promise<T> | undefined {
    return this.tasks.get(index);
  }

  clear(): void {
    this.tasks.clear();
  }
}
