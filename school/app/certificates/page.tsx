import type { Metadata } from "next";
import CertificatesClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My Certificates | U2Algo School",
  description:
    "View and share your earned trading education certificates from U2Algo School.",
  alternates: { canonical: "/certificates" },
};

export default function CertificatesPage() {
  return <CertificatesClient />;
}
