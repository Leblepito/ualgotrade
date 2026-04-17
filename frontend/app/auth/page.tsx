import type { Metadata } from "next";
import AuthClient from "./AuthClient";

// Auth pages must not be statically cached — content depends on auth state
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in or create an account to access the U2Algo platform.",
  alternates: { canonical: "/auth" },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AuthPage() {
  return <AuthClient />;
}

