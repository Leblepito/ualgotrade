import type { Metadata } from "next";
import { AgentDashboard } from "./AgentDashboard";

export const metadata: Metadata = {
  title: "Agent Komuta Merkezi",
  description: "AI agent takimini izle, gorev ver, iletisim kur",
};

export default function AgentCommandPage() {
  return <AgentDashboard />;
}
