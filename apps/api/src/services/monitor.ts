import type { Db } from "../lib/db";

/**
 * Сайт кузатуви (Healthchecks.io, бепул): ҳар 5 дақиқада база ва сайтни текширади ва натижани юборади.
 * Ҳаммаси жойида — оддий ping; муаммо бўлса — «/fail» ва сабаби. Ping умуман келмай қолса (сервер ўчган),
 * Healthchecks ўзи огоҳлантиради. Хабар Telegram'га ёки почтага келади (Healthchecks'да созланади).
 */
export class SiteMonitor {
  constructor(
    private deps: {
      db: Db;
      pingUrl: string;
      webUrl: string;
      fetchFn?: typeof fetch;
    },
  ) {}

  /** Муаммолар рўйхати (бўш — ҳаммаси жойида). */
  async problems(): Promise<string[]> {
    const { db, webUrl } = this.deps;
    const fetchFn = this.deps.fetchFn ?? fetch;
    const out: string[] = [];
    try {
      await Promise.race([db.$queryRaw`SELECT 1`, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 10_000))]);
    } catch (e) {
      out.push(`database: ${e instanceof Error ? e.message.slice(0, 200) : "error"}`);
    }
    if (/^https:\/\//.test(webUrl)) {
      try {
        const res = await fetchFn(webUrl, { signal: AbortSignal.timeout(30_000) });
        if (res.status >= 500) out.push(`website: HTTP ${res.status}`);
      } catch (e) {
        out.push(`website: ${e instanceof Error ? e.message.slice(0, 200) : "error"}`);
      }
    }
    return out;
  }

  async run(): Promise<string[]> {
    const fetchFn = this.deps.fetchFn ?? fetch;
    const problems = await this.problems();
    const url = problems.length ? `${this.deps.pingUrl}/fail` : this.deps.pingUrl;
    await fetchFn(url, { method: "POST", body: problems.join("\n") || "ok", signal: AbortSignal.timeout(15_000) }).catch(() => {});
    return problems;
  }
}
