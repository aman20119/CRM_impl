import { AiAssistant } from "@/components/shell/ai-assistant";
import { CommandPalette } from "@/components/shell/command-palette";
import { ShellProvider } from "@/components/shell/shell-context";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { Aurora } from "@/components/ui/aurora";
import { requireUser } from "@/lib/auth";
import type { Role } from "@/lib/constants";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <ShellProvider user={{ id: user.id, name: user.name, email: user.email, role: user.role as Role }}>
      <Aurora />
      <Sidebar />
      <div className="lg:pl-64">
        <Topbar />
        <main className="mx-auto max-w-[1500px] px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
      <CommandPalette />
      <AiAssistant />
    </ShellProvider>
  );
}
