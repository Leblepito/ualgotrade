import { Suspense } from "react";
import { TradingHubProvider } from "@/contexts/TradingHubContext";
import TradingHubClient from "./TradingHubClient";

export const metadata = {
  title: "Trading Hub | u2Algo",
  description: "Unified trading command center — signals, positions, bot control, and market analysis.",
};

export default function TradingPage() {
  return (
    <TradingHubProvider>
      <Suspense>
        <TradingHubClient />
      </Suspense>
    </TradingHubProvider>
  );
}
