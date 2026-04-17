import { render, screen } from "@testing-library/react";

jest.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "en",
    setLocale: jest.fn(),
  }),
}));

// Mock chart sub-modules before importing the component
const mockChart = {
  addCandlestickSeries: jest.fn(() => ({
    setData: jest.fn(),
    update: jest.fn(),
    createPriceLine: jest.fn(),
    removePriceLine: jest.fn(),
    setMarkers: jest.fn(),
  })),
  addHistogramSeries: jest.fn(() => ({
    setData: jest.fn(),
    update: jest.fn(),
  })),
  applyOptions: jest.fn(),
  remove: jest.fn(),
  timeScale: jest.fn(() => ({
    fitContent: jest.fn(),
    subscribeVisibleTimeRangeChange: jest.fn(),
    unsubscribeVisibleTimeRangeChange: jest.fn(),
    subscribeVisibleLogicalRangeChange: jest.fn(),
    unsubscribeVisibleLogicalRangeChange: jest.fn(),
    getVisibleLogicalRange: jest.fn(),
  })),
  subscribeCrosshairMove: jest.fn(),
  unsubscribeCrosshairMove: jest.fn(),
};

const mockCandleSeries = {
  setData: jest.fn(),
  update: jest.fn(),
  createPriceLine: jest.fn(),
  removePriceLine: jest.fn(),
  setMarkers: jest.fn(),
};

const mockVolumeSeries = {
  setData: jest.fn(),
  update: jest.fn(),
};

jest.mock("@/components/chart/ChartCore", () => ({
  createChartSetup: jest.fn(() => ({
    chart: mockChart,
    candleSeries: mockCandleSeries,
    volumeSeries: mockVolumeSeries,
  })),
  mapCandles: jest.fn(() => []),
  fetchCandles: jest.fn(() => Promise.resolve([])),
  fetchLatestPrice: jest.fn(() => Promise.resolve({ price: 50000 })),
  CANDLE_POLL_MS: 30000,
  PRICE_POLL_MS: 5000,
}));

jest.mock("@/components/chart/IndicatorOverlays", () => ({
  drawIndicatorOverlays: jest.fn(),
  unixSecondsAsTime: jest.fn((t: number) => t),
  timeAsUnixSeconds: jest.fn((t: number) => t),
}));

jest.mock("@/components/chart/ChartControls", () => ({
  ChartControls: ({ symbol, interval }: { symbol: string; interval: string }) => (
    <div data-testid="chart-controls">
      {symbol} / {interval}
    </div>
  ),
}));

jest.mock("@/components/chart/useWebSocket", () => ({
  useKlineWebSocket: jest.fn(() => ({ connected: false })),
}));

jest.mock("@/components/chart/useIndicators", () => ({
  useIndicators: jest.fn(() => ({
    srRef: { current: null },
    msRef: { current: null },
    ewRef: { current: null },
    fetchIndicatorsShared: jest.fn(() => Promise.resolve()),
    updateFrontendIndicators: jest.fn(),
  })),
}));

jest.mock("@/components/chart/useDrawings", () => ({
  useDrawings: jest.fn(() => ({
    drawingStateRef: { current: null },
    tempDrawingRef: { current: null },
    handleDrawingMouseDown: jest.fn(),
    handleDrawingMouseMove: jest.fn(),
    handleDrawingMouseUp: jest.fn(),
  })),
}));

jest.mock("@/components/chart/PositionOverlay", () => ({
  addPositionOverlay: jest.fn(() => []),
  removePositionOverlay: jest.fn(),
}));

jest.mock("@/components/chart/TradeHistoryOverlay", () => ({
  applyTradeHistoryOverlay: jest.fn(() => jest.fn()),
}));

jest.mock("@/components/chart/PositionInfoCard", () => ({
  __esModule: true,
  default: () => <div data-testid="position-info-card" />,
}));

// Mock ResizeObserver
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock canvas getContext
HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
  clearRect: jest.fn(),
  setTransform: jest.fn(),
  fillRect: jest.fn(),
  fillText: jest.fn(),
  measureText: jest.fn(() => ({ width: 0 })),
  beginPath: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  stroke: jest.fn(),
  save: jest.fn(),
  restore: jest.fn(),
  arc: jest.fn(),
  fill: jest.fn(),
  closePath: jest.fn(),
  setLineDash: jest.fn(),
  strokeRect: jest.fn(),
  drawImage: jest.fn(),
})) as unknown as CanvasRenderingContext2D;

// Mock requestAnimationFrame
global.requestAnimationFrame = jest.fn((cb) => {
  cb(0);
  return 0;
});
global.cancelAnimationFrame = jest.fn();

// Import after all mocks
import { FinancialChart } from "@/components/FinancialChart";

beforeEach(() => {
  jest.clearAllMocks();
});

describe("FinancialChart", () => {
  const defaultProps = {
    symbol: "BTCUSDT",
    interval: "1h",
    enabledIndicators: {} as Record<string, boolean>,
  };

  it("renders without crashing", () => {
    const { container } = render(<FinancialChart {...defaultProps} />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it("renders the chart container div", () => {
    const { container } = render(<FinancialChart {...defaultProps} />);
    const rootDiv = container.firstChild as HTMLElement;
    expect(rootDiv).toHaveClass("w-full", "h-full", "relative");
  });

  it("renders ChartControls with symbol and interval", () => {
    render(<FinancialChart {...defaultProps} />);
    expect(screen.getByTestId("chart-controls")).toBeInTheDocument();
    expect(screen.getByTestId("chart-controls")).toHaveTextContent("BTCUSDT / 1h");
  });

  it("renders canvas elements for overlays and drawings", () => {
    const { container } = render(<FinancialChart {...defaultProps} />);
    const canvases = container.querySelectorAll("canvas");
    expect(canvases.length).toBeGreaterThanOrEqual(2);
  });

  it("accepts different symbol prop", () => {
    render(<FinancialChart {...defaultProps} symbol="ETHUSDT" />);
    expect(screen.getByTestId("chart-controls")).toHaveTextContent("ETHUSDT / 1h");
  });

  it("does not show error state initially", () => {
    render(<FinancialChart {...defaultProps} />);
    expect(screen.queryByText("Chart Unavailable")).not.toBeInTheDocument();
  });
});
