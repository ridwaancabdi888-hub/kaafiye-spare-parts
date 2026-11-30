export type Currency = "USD" | "SLSH";
export const CURRENCIES: Currency[] = ["USD", "SLSH"];
export const TIME_ZONE = "Africa/Mogadishu"; // Hargeisa local time (UTC+3)
export const EDIT_WINDOW_MS = 5 * 60 * 60 * 1000;

const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdPreciseFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** $1,180.00 */
export const fmtUsd = (v: unknown) => usdFmt.format(num(v));
/** Unit costs like $0.625 keep up to 4 decimals. */
export const fmtUsdPrecise = (v: unknown) => usdPreciseFmt.format(num(v));
/** 118,000 SlSh */
export const fmtSlsh = (v: unknown) => `${(Math.abs(num(v) % 1) > 0 ? numFmt : intFmt).format(num(v))} SlSh`;
export const fmtMoney = (v: unknown, c: Currency) => (c === "USD" ? fmtUsd(v) : fmtSlsh(v));
export const DISPLAY_CURRENCY_COOKIE = "kaafiye_cur";

/**
 * Display-only pick between a stored USD total and its SlSh twin (`<key>_usd` / `<key>_slsh`).
 * Both come from each record's own saved rate, so a later rate change never alters them.
 */
export function pickMoney(row: object | null | undefined, key: string, c: Currency) {
  return fmtMoney((row as Record<string, unknown> | null | undefined)?.[`${key}_${c === "USD" ? "usd" : "slsh"}`], c);
}
export const fmtInt = (v: unknown) => intFmt.format(num(v));
export const fmtNum = (v: unknown) => numFmt.format(num(v));

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const round4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;

export function toUsd(amount: number, currency: Currency, slshPerUsd: number) {
  return currency === "USD" ? amount : round4(amount / slshPerUsd);
}
export function fromUsd(usd: number, currency: Currency, slshPerUsd: number) {
  return currency === "USD" ? usd : usd * slshPerUsd;
}

/** Mirrors public._banjarka_values in SQL (UI preview only; the DB is authoritative). */
export function banjarkaSplit(gross: number, expenses: number) {
  const g = round2(gross);
  const e = round2(expenses || 0);
  if (!(g >= 0) || !(e >= 0)) return { ok: false as const, reason: "INVALID_AMOUNT" as const };
  if (e > g) return { ok: false as const, reason: "EXPENSES_EXCEED_GROSS" as const };
  const net = round2(g - e);
  const worker = round2(net / 2);
  return { ok: true as const, gross: g, expenses: e, net, worker, shop: round2(net - worker) };
}

// Dates are formatted by hand so Somali screens never show English month names
// (and server/client output is identical, avoiding hydration mismatches).
const MONTHS = {
  so: ["Jan", "Feb", "Mar", "Abr", "May", "Jun", "Luu", "Ogo", "Seb", "Okt", "Nof", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
const MONTHS_LONG = {
  so: ["Jannaayo", "Febraayo", "Maarso", "Abriil", "May", "Juun", "Luuliyo", "Ogosto", "Sebtembar", "Oktoobar", "Nofembar", "Desembar"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
const WEEKDAYS = {
  so: ["Axad", "Isniin", "Talaado", "Arbaco", "Khamiis", "Jimco", "Sabti"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE, year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short",
});
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function dateParts(d: string | Date) {
  const o: Record<string, string> = {};
  for (const p of partsFmt.formatToParts(new Date(d))) o[p.type] = p.value;
  return { y: o.year, m: Number(o.month) - 1, d: Number(o.day), hh: o.hour === "24" ? "00" : o.hour, mm: o.minute, wd: WD.indexOf(o.weekday) };
}
const L = (lang: string) => (lang === "en" ? "en" : "so");

/** 2 Nof 2026 */
export function fmtDate(iso: string | Date, lang: string) {
  const p = dateParts(iso);
  return `${p.d} ${MONTHS[L(lang)][p.m]} ${p.y}`;
}
/** 2 Nof 2026, 14:05 (24h) */
export function fmtDateTime(iso: string | Date, lang: string) {
  const p = dateParts(iso);
  return `${p.d} ${MONTHS[L(lang)][p.m]} ${p.y}, ${p.hh}:${p.mm}`;
}
/** Isniin, 2 Nofembar 2026 */
export function fmtLongDate(iso: string | Date, lang: string) {
  const p = dateParts(iso);
  return `${WEEKDAYS[L(lang)][p.wd]}, ${p.d} ${MONTHS_LONG[L(lang)][p.m]} ${p.y}`;
}
/** Work dates are plain YYYY-MM-DD values. */
export function fmtWorkDate(ymd: string, lang: string) {
  return fmtDate(`${ymd}T12:00:00+03:00`, lang);
}

/** YYYY-MM-DD in Hargeisa time. */
export function localDate(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function monthStart(d = new Date()) {
  return `${localDate(d).slice(0, 7)}-01`;
}

/** Saturday that starts the current Hargeisa work week (Saturday–Friday). */
export function weekStart(d = new Date()) {
  const today = localDate(d);
  const noon = new Date(`${today}T12:00:00+03:00`);
  const back = (noon.getUTCDay() + 1) % 7; // Sat → 0, Sun → 1, … Fri → 6
  return localDate(new Date(noon.getTime() - back * 86400000));
}

/**
 * A real calendar day written as YYYY-MM-DD. "2026-13-01" or "2026-02-31" are rejected: they crashed
 * the date maths (RangeError) or made Postgres reject the report query, so the page showed nothing.
 */
export function isYmd(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "1900-01-01";
}

export type Period = "today" | "week" | "month" | "all" | "custom";
export function periodRange(period: Period, from?: string, to?: string): { from: string | null; to: string | null } {
  const today = localDate();
  if (period === "today") return { from: today, to: today };
  if (period === "week") return { from: weekStart(), to: today };
  if (period === "month") return { from: monthStart(), to: today };
  if (period === "custom") {
    const f = isYmd(from) ? from : null;
    const t = isYmd(to) ? to : null;
    // Typed the dates the wrong way round: show the range they meant instead of an empty report.
    return f && t && f > t ? { from: t, to: f } : { from: f, to: t };
  }
  return { from: null, to: null };
}
/** ISO bounds for created_at filters (Hargeisa is UTC+3, no DST). */
export function rangeToIso(r: { from: string | null; to: string | null }) {
  const start = r.from ? new Date(`${r.from}T00:00:00+03:00`).toISOString() : null;
  const end = r.to ? new Date(new Date(`${r.to}T00:00:00+03:00`).getTime() + 86400000).toISOString() : null;
  return { start, end };
}

export function editTimeLeft(createdAt: string, now = Date.now()) {
  return new Date(createdAt).getTime() + EDIT_WINDOW_MS - now;
}
export function fmtDuration(ms: number, lang = "so") {
  const m = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(m / 60);
  return L(lang) === "en" ? `${h}h ${m % 60}m` : `${h} saac ${m % 60} daq`;
}
