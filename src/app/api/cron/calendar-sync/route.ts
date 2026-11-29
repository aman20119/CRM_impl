import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { syncConnection } from "@/lib/calendar/sync";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Periodic two-way sync for all connected calendars. Call e.g. every 10 minutes with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || secret.length < 32 || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const conns = await db.calendarConnection.findMany({ select: { id: true } });
  const results: Record<string, number> = {};
  for (const c of conns) {
    const r = await syncConnection(c.id);
    results[r] = (results[r] ?? 0) + 1;
  }
  return NextResponse.json({ connections: conns.length, results });
}
