import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { getDict } from "@/i18n";

export const metadata: Metadata = { title: getDict("my").meta.loginTitle };

export default function LoginPage() {
  return <AuthShell locale="my" mode="login" />;
}
