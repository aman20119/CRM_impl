import { CalendarClock, CalendarDays, Car, Handshake, LayoutDashboard, Magnet, MessageSquareText, Settings, ShieldCheck, Users } from "lucide-react";
import type { Dictionary } from "@/i18n";
import type { Role } from "@/lib/constants";

export type NavItem = { href: string; label: keyof Dictionary["nav"]; icon: typeof Car; section: "main" | "sales" | "stock" | "admin"; roles?: Role[] };

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "dashboard", icon: LayoutDashboard, section: "main" },
  { href: "/calendar", label: "calendar", icon: CalendarDays, section: "main" },
  { href: "/leads", label: "leads", icon: Magnet, section: "sales" },
  { href: "/customers", label: "customers", icon: Users, section: "sales" },
  { href: "/test-drives", label: "testDrives", icon: CalendarClock, section: "sales" },
  { href: "/deals", label: "deals", icon: Handshake, section: "sales" },
  { href: "/templates", label: "templates", icon: MessageSquareText, section: "sales" },
  { href: "/vehicles", label: "vehicles", icon: Car, section: "stock" },
  { href: "/team", label: "team", icon: ShieldCheck, section: "admin", roles: ["OWNER", "MANAGER"] },
  { href: "/settings", label: "settings", icon: Settings, section: "admin" },
];
