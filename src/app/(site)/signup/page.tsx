import type { Metadata } from "next";
import { AuthForm } from "../account/_components/auth-form";
import { AuthShell } from "../account/_components/auth-shell";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default function SignupPage() {
  return (
    <AuthShell
      eyebrow="Join Apex"
      title="Create account"
      lede="Follow F1, F2 and F3 drivers and teams, save custom news feeds and keep a reading list. Email and password only — no tracking."
    >
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
