import DeployClient from "./DeployClient";
import { createPageMetadata } from "@/lib/metadata";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Deploy Strategy as Bot",
  description: "Connect your exchange, configure risk settings, and deploy your AI trading strategy.",
  path: "/strategies/deploy",
});

export default function DeployPage() {
  return <DeployClient />;
}
