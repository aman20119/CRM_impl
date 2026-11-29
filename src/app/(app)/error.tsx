"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { useI18n } from "@/i18n/client";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <Card>
      <EmptyState title={t.common.error} action={<Button variant="secondary" onClick={reset}><RotateCcw className="h-4 w-4" />Retry</Button>} />
    </Card>
  );
}
