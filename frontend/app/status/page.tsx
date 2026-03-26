import type { Metadata } from "next";
import { StatusClient } from "./StatusClient";

export const metadata: Metadata = {
  title: "System Status | u2Algo — Real-Time Service Health",
  description:
    "Live status of u2Algo services: Frontend, Backend API, AI Engine, WebSocket, Database, and Binance Feed. 99.97% uptime over the last 90 days.",
  alternates: { canonical: "https://u2algo.com/status" },
};

export default function StatusPage() {
  return <StatusClient />;
}
