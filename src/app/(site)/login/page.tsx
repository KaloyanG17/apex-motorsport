import type { Metadata } from "next";
import { AuthForm } from "../account/_components/auth-form";
import { AuthShell } from "../account/_components/auth-shell";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthShell eyebrow="Account" title="Sign in" lede="Saved feeds, followed drivers and teams, and bookmarks — across every device.">
      <AuthForm mode="login" />
    </AuthShell>
  );
}
