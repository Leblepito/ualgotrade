import type { Metadata } from "next";
import SettingsClient from "./SettingsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings | U2Algo",
  description: "Manage your account profile, API keys, notifications, security, and billing preferences.",
  alternates: { canonical: "/settings" },
};

export default function SettingsPage() {
  return <SettingsClient />;
}
