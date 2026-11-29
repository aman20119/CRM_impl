import "server-only";
import { scoreLead } from "./ai";
import { db } from "./db";

export async function refreshLeadScore(id: string) {
  const lead = await db.lead.findUnique({
    where: { id },
    include: { vehicle: { select: { listPrice: true } }, _count: { select: { activities: true, testDrives: true } } },
  });
  if (!lead) return;
  const { score } = scoreLead({ ...lead, activityCount: lead._count.activities, testDriveCount: lead._count.testDrives });
  if (score !== lead.score) await db.lead.update({ where: { id }, data: { score }, select: { id: true } });
}
