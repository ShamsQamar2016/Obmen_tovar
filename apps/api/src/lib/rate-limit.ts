/**
 * Оддий хотирадаги чеклов: калит бўйича вақт ойнаси ичидаги уринишлар сони.
 * Битта сервер учун етарли (Render'да API битта нусхада ишлайди).
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  private recent(key: string, now: number): number[] {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length) this.hits.set(key, list);
    else this.hits.delete(key);
    return list;
  }

  blocked(key: string): boolean {
    return this.recent(key, Date.now()).length >= this.limit;
  }

  hit(key: string) {
    const now = Date.now();
    const list = this.recent(key, now);
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 10_000) {
      for (const k of this.hits.keys()) this.recent(k, now);
    }
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}
