/** Client-safe calendar helpers (no Node APIs). Dates are handled in the runtime's local time. */

export const CALENDAR_VIEWS = ["month", "week", "agenda"] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

const DAY = 86_400_000;

export function parseYmd(value: string | undefined | null) {
  const m = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return startOfDay(new Date());
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? startOfDay(new Date()) : d;
}

export function ymd(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
}

/** Monday-based week start (German convention). */
export function startOfWeek(d: Date) {
  const day = startOfDay(d);
  return addDays(day, -((day.getDay() + 6) % 7));
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Visible [from, to) range and the anchor dates for prev / next navigation. */
export function viewRange(view: CalendarView, anchor: Date) {
  if (view === "week") {
    const from = startOfWeek(anchor);
    return { from, to: addDays(from, 7), prev: addDays(from, -7), next: addDays(from, 7) };
  }
  if (view === "agenda") {
    const from = startOfDay(anchor);
    return { from, to: addDays(from, 30), prev: addDays(from, -30), next: addDays(from, 30) };
  }
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const from = startOfWeek(first);
  return { from, to: addDays(from, 42), prev: new Date(first.getFullYear(), first.getMonth() - 1, 1), next: new Date(first.getFullYear(), first.getMonth() + 1, 1) };
}

/** All-day dates are stored as UTC midnight; map them to the same calendar date in local time. */
export function itemRange(it: { start: string; end: string; allDay: boolean }) {
  const s = new Date(it.start);
  const e = new Date(it.end);
  if (!it.allDay) return { start: s, end: e };
  const local = (d: Date) => new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const start = local(s);
  const end = local(e);
  return { start, end: end > start ? end : addDays(start, 1) };
}

/** Whether an item [start, end) touches the given local day. All-day items use their exclusive end. */
export function overlapsDay(start: Date, end: Date, day: Date) {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = dayStart + DAY;
  return start.getTime() < dayEnd && Math.max(end.getTime(), start.getTime() + 1) > dayStart;
}

/** Assigns overlapping timed items to side-by-side columns (week view). */
export function layoutColumns<T extends { start: number; end: number }>(items: T[]) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: (T & { col: number; cols: number })[] = [];
  let cluster: (T & { col: number; cols: number })[] = [];
  let clusterEnd = -Infinity;
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    for (const c of cluster) c.cols = cols;
    out.push(...cluster);
    cluster = [];
  };
  for (const item of sorted) {
    if (item.start >= clusterEnd && cluster.length) flush();
    const taken = new Set(cluster.filter((c) => c.end > item.start).map((c) => c.col));
    let col = 0;
    while (taken.has(col)) col++;
    cluster.push({ ...item, col, cols: 1 });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  if (cluster.length) flush();
  return out;
}
