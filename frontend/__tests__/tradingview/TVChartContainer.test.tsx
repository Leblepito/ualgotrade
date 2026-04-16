/**
 * Unit tests for TVChartContainer
 */

import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

// Mock the datafeed module
jest.mock("@/lib/tradingview/datafeed", () => ({
  BinanceDatafeed: jest.fn(() => ({
    onReady: jest.fn(),
    searchSymbols: jest.fn(),
    resolveSymbol: jest.fn(),
    getBars: jest.fn(),
    subscribeBars: jest.fn(),
    unsubscribeBars: jest.fn(),
    destroy: jest.fn(),
  })),
}));

// Import after mock

describe("TVChartContainer", () => {
  beforeEach(() => {
    (global.fetch as jest.Mock) = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows error UI when library HEAD check returns 404", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 404,
    });

    // Dynamic import to avoid SSR issues
    const { TVChartContainer } = await import(
      "@/components/chart/TVChartContainer"
    );

    render(<TVChartContainer />);

    await waitFor(() => {
      expect(
        screen.getByRole("heading",{name:/TradingView Chart/i})
      ).toBeInTheDocument();
    });

    // Should show the error message
    expect(
      screen.getByText(/not found/i)
    ).toBeInTheDocument();
  });

  it("shows error UI when fetch throws", async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(
      new Error("Network error")
    );

    const { TVChartContainer } = await import(
      "@/components/chart/TVChartContainer"
    );

    render(<TVChartContainer />);

    await waitFor(() => {
      expect(
        screen.getByText(/not found/i)
      ).toBeInTheDocument();
    });
  });

  it("renders container div when library HEAD succeeds", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
    });

    const { TVChartContainer } = await import(
      "@/components/chart/TVChartContainer"
    );

    const { container } = render(<TVChartContainer />);

    await waitFor(() => {
      // When library is found, it renders the container div (no error)
      expect(
        screen.queryByText(/not found/i)
      ).not.toBeInTheDocument();
    });

    // The container div should exist
    expect(container.querySelector("div")).toBeInTheDocument();
  });
});