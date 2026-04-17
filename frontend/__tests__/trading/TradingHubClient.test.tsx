/**
 * Tests for TradingHubClient — tab navigation, kill switch banner, bot status pill.
 */

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";

/* ── Mock next/navigation ────────────────────────────────────────────── */

const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ replace: mockReplace }),
}));

/* ── Mock lucide-react (ESM → CJS transform issue) ──────────────────── */
jest.mock("lucide-react", () => ({
  LayoutDashboard: (props: any) => <span data-testid="icon-dashboard" {...props} />,
  Radio: (props: any) => <span data-testid="icon-radio" {...props} />,
  Wallet: (props: any) => <span data-testid="icon-wallet" {...props} />,
  Bot: (props: any) => <span data-testid="icon-bot" {...props} />,
  Settings: (props: any) => <span data-testid="icon-settings" {...props} />,
  BarChart3: (props: any) => <span data-testid="icon-chart" {...props} />,
}));

/* ── Mock TradingHubContext ──────────────────────────────────────────── */

const defaultHub = {
  isBotRunning: false,
  wsStatus: "connected" as const,
  signalCount: 5,
  killSwitch: false,
  botStatus: null as any,
  openPositionCount: 2,
  selectedSymbol: "BTCUSDT",
  selectedTimeframe: "4h",
  setSelectedSymbol: jest.fn(),
  setSelectedTimeframe: jest.fn(),
  scanTimeframe: "1h",
  setScanTimeframe: jest.fn(),
  isTimeframeSynced: true,
  navigateToChart: jest.fn(),
  activePositions: [],
  sealedOrders: [],
  isDemo: false,
  swarmStatus: null,
  signals: [],
  rawSignals: [],
  signalToasts: [],
  alertToasts: [],
  dismissSignalToast: jest.fn(),
  dismissAlertToast: jest.fn(),
  planCode: "pro",
  delayMs: 0,
  isRealtime: true,
  totalPnl: 0,
};

let currentHub = { ...defaultHub };

jest.mock("@/contexts/TradingHubContext", () => ({
  useTradingHub: () => currentHub,
}));

/* ── Mock i18n ─────────────────────────────────────────────────────── */
const I18N_MAP: Record<string, string> = {
  "trading.hub.tab.overview": "Overview",
  "trading.hub.tab.signals": "Signals",
  "trading.hub.tab.positions": "Positions",
  "trading.hub.tab.botControl": "Bot Control",
  "trading.hub.title": "Trading Hub",
  "trading.hub.subtitle": "AI-powered trading command center",
  "trading.hub.botRunning": "Bot Running",
  "trading.hub.botStopped": "Bot Stopped",
  "trading.hub.live": "Live",
  "trading.hub.offline": "Offline",
  "trading.hub.killSwitch": "Kill Switch Active",
  "trading.hub.killSwitchDefault": "Trading halted",
  "trading.hub.signals_count": "{count} signals",
};

jest.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, any>) => {
      let value = I18N_MAP[key] ?? key;
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          value = value.replace(`{${k}}`, String(v));
        });
      }
      return value;
    },
    locale: "en",
    setLocale: jest.fn(),
  }),
}));

/* ── Mock tab components ─────────────────────────────────────────────── */

jest.mock(
  "@/app/(platform)/trading/TradingOverviewTab",
  () => function MockOverview() { return <div data-testid="tab-overview">Overview Content</div>; },
);
jest.mock(
  "@/app/(platform)/trading/TradingSignalsTab",
  () => function MockSignals() { return <div data-testid="tab-signals">Signals Content</div>; },
);
jest.mock(
  "@/app/(platform)/trading/TradingPositionsTab",
  () => function MockPositions() { return <div data-testid="tab-positions">Positions Content</div>; },
);
jest.mock(
  "@/app/(platform)/trading/TradingBotControlTab",
  () => function MockBot() { return <div data-testid="tab-bot">Bot Content</div>; },
);

import TradingHubClient from "@/app/(platform)/trading/TradingHubClient";

/* ── Tests ────────────────────────────────────────────────────────────── */

describe("TradingHubClient", () => {
  beforeEach(() => {
    currentHub = { ...defaultHub };
    mockReplace.mockClear();
  });

  it("renders all 4 tab buttons", () => {
    render(<TradingHubClient />);
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("Signals")).toBeInTheDocument();
    expect(screen.getByText("Positions")).toBeInTheDocument();
    expect(screen.getByText("Bot Control")).toBeInTheDocument();
  });

  it("shows Overview tab content by default", () => {
    render(<TradingHubClient />);
    expect(screen.getByTestId("tab-overview")).toBeInTheDocument();
    expect(screen.queryByTestId("tab-signals")).not.toBeInTheDocument();
  });

  it("switches to Signals tab on click", () => {
    render(<TradingHubClient />);
    fireEvent.click(screen.getByText("Signals"));
    expect(screen.getByTestId("tab-signals")).toBeInTheDocument();
    expect(screen.queryByTestId("tab-overview")).not.toBeInTheDocument();
  });

  it("switches to Positions tab on click", () => {
    render(<TradingHubClient />);
    fireEvent.click(screen.getByText("Positions"));
    expect(screen.getByTestId("tab-positions")).toBeInTheDocument();
  });

  it("switches to Bot Control tab on click", () => {
    render(<TradingHubClient />);
    fireEvent.click(screen.getByText("Bot Control"));
    expect(screen.getByTestId("tab-bot")).toBeInTheDocument();
  });

  it("shows Kill Switch banner when killSwitch is true", () => {
    currentHub = { ...defaultHub, killSwitch: true };
    render(<TradingHubClient />);
    expect(screen.getByText("Kill Switch Active")).toBeInTheDocument();
  });

  it("does NOT show Kill Switch banner when killSwitch is false", () => {
    render(<TradingHubClient />);
    expect(screen.queryByText("Kill Switch Active")).not.toBeInTheDocument();
  });

  it("shows 'Bot Running' pill when bot is running", () => {
    currentHub = { ...defaultHub, isBotRunning: true };
    render(<TradingHubClient />);
    expect(screen.getByText("Bot Running")).toBeInTheDocument();
  });

  it("shows 'Bot Stopped' pill when bot is stopped", () => {
    currentHub = { ...defaultHub, isBotRunning: false };
    render(<TradingHubClient />);
    expect(screen.getByText("Bot Stopped")).toBeInTheDocument();
  });

  it("shows signal count badge", () => {
    currentHub = { ...defaultHub, signalCount: 5 };
    render(<TradingHubClient />);
    expect(screen.getByText("5 signals")).toBeInTheDocument();
  });

  it("updates URL when switching tabs", () => {
    render(<TradingHubClient />);
    fireEvent.click(screen.getByText("Signals"));
    expect(mockReplace).toHaveBeenCalledWith("/trading?tab=signals", { scroll: false });
  });
});
