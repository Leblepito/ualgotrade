import { SwarmProvider } from "@/contexts/SwarmWebSocketContext";
import { TradingProvider } from "@/contexts/TradingContext";
import { DemoModeBanner } from "@/components/DemoModeBanner";
import { SignalNotificationTray } from "@/components/SignalNotificationTray";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default function PlatformLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthGuard>
      <SwarmProvider>
        <TradingProvider>
          <ErrorBoundary>
            <DemoModeBanner />
            {children}
            <SignalNotificationTray />
          </ErrorBoundary>
        </TradingProvider>
      </SwarmProvider>
    </AuthGuard>
  );
}
