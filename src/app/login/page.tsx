import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { LoginView } from "./login-view";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage() {
  const { t } = await getT();
  return <LoginView title={t.login.title} />;
}
