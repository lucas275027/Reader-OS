export class TtsSessionGate {
  private readonly cancelled = new Set<string>();

  cancel(sessionId: string): void {
    this.cancelled.add(sessionId);
    if (this.cancelled.size > 256) {
      const oldest = this.cancelled.values().next().value as string | undefined;
      if (oldest) this.cancelled.delete(oldest);
    }
  }

  isCancelled(sessionId: string): boolean {
    return this.cancelled.has(sessionId);
  }

  async run<T>(sessionId: string, task: () => Promise<T>): Promise<T | null> {
    if (this.cancelled.has(sessionId)) return null;
    const result = await task();
    return this.cancelled.has(sessionId) ? null : result;
  }

  clear(): void {
    this.cancelled.clear();
  }
}
