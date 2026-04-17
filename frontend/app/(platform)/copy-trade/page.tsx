import type { Metadata } from "next";
import { CopyTradeClient } from "./CopyTradeClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Copy Trade | U2Algo",
  description: "Follow top crypto traders and automatically copy their positions with customizable risk controls.",
  alternates: { canonical: "/copy-trade" },
};

export default function CopyTradePage() {
  return <CopyTradeClient />;
}
