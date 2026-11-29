"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { useI18n } from "@/i18n/client";
import type { ActionResult } from "@/lib/action";

export function useAction() {
  const { t } = useI18n();
  const [pending, start] = useTransition();

  const run = <T,>(fn: () => Promise<ActionResult<T>>, opts?: { success?: string | false; onSuccess?: (data: T | undefined) => void }) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (opts?.success !== false) toast.success(opts?.success ?? t.common.saved);
        opts?.onSuccess?.(r.data);
        return;
      }
      if (r.error === "FORBIDDEN") toast.error(t.common.forbidden);
      else if (r.error === "VALIDATION" && r.fields) {
        const known: Record<string, string> = { CONFLICT: t.testDrives.conflict, LICENSE_AND_WAIVER_REQUIRED: t.testDrives.licenseRequired, VEHICLE_UNAVAILABLE: t.deals.vehicleUnavailable, END_BEFORE_START: t.calendar.endBeforeStart, SUBJECT_REQUIRED: t.templates.subjectRequired, ...t.messages.blocked };
        toast.error(Object.entries(r.fields).map(([k, v]) => known[v] ?? `${k}: ${v}`).join("\n"));
      }
      else toast.error(t.common.error);
    });

  return { pending, run };
}

export function enumOptions<K extends string>(labels: Record<K, string>, values: readonly K[]) {
  return values.map((v) => ({ value: v, label: labels[v] }));
}
