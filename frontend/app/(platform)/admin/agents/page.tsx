import type { Metadata } from "next";
import { AgentManagementClient } from "./AgentManagementClient";

export const metadata: Metadata = {
  title: "Agent Management | Admin — u2Algo",
  description: "COWORK agent monitoring dashboard — real-time status, task counts, and event feed",
};

export default function AgentManagementPage() {
  return <AgentManagementClient />;
}
