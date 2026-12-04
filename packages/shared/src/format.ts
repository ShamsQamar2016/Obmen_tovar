import { CATEGORIES } from "./constants";

/** 1500000 -> "1 500 000 сўм" */
export function formatSum(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const s = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${s} сўм`;
}

/** Таклифдаги пул қўшимчасини одамга тушунарли қилиб ёзади. */
export function describeCash(cashTopUp: number, fromName: string, toName: string): string | null {
  if (!cashTopUp) return null;
  return cashTopUp > 0
    ? `${fromName} устига ${formatSum(cashTopUp)} қўшади`
    : `${toName} устига ${formatSum(-cashTopUp)} қўшади`;
}

export function categoryLabel(id: string): string {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? `${c.icon} ${c.label}` : id;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function timeAgo(iso: string, now: Date = new Date()): string {
  const diff = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "ҳозиргина";
  if (diff < 3600) return `${Math.floor(diff / 60)} дақиқа олдин`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} соат олдин`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} кун олдин`;
  return formatDate(iso);
}
