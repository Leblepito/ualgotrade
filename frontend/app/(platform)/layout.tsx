import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { SwarmProvider } from "@/contexts/SwarmWebSocketContext";
import { TradingProvider } from "@/contexts/TradingContext";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { SignalNotificationTray } from "@/components/SignalNotificationTray";

export default function PlatformLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SwarmProvider>
      <TradingProvider>
        <DemoModeBanner />
        {children}
        <SignalNotificationTray />
      </TradingProvider>
    </SwarmProvider>
  );
}
