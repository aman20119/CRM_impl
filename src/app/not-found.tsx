import Link from "next/link";
import { AiOrb, Aurora } from "@/components/ui/aurora";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
      <Aurora />
      <AiOrb size={72} />
      <h1 className="font-display text-7xl font-bold text-gradient">404</h1>
      <Button asChild variant="secondary"><Link href="/dashboard">Dashboard</Link></Button>
    </div>
  );
}
