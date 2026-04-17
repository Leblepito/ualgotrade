import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SymbolSelector } from "@/components/SymbolSelector";

jest.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "en",
    setLocale: jest.fn(),
  }),
}));

// Mock fetch to avoid real Binance API calls
const mockSymbols = {
  symbols: [
    { symbol: "BTCUSDT", baseAsset: "BTC", quoteAsset: "USDT", status: "TRADING" },
    { symbol: "ETHUSDT", baseAsset: "ETH", quoteAsset: "USDT", status: "TRADING" },
    { symbol: "SOLUSDT", baseAsset: "SOL", quoteAsset: "USDT", status: "TRADING" },
    { symbol: "DOGEUSDT", baseAsset: "DOGE", quoteAsset: "USDT", status: "TRADING" },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  global.fetch = jest.fn(() =>
    Promise.resolve({
      json: () => Promise.resolve(mockSymbols),
    })
  ) as jest.Mock;
});

describe("SymbolSelector", () => {
  const defaultProps = {
    currentSymbol: "BTCUSDT",
    onSymbolChange: jest.fn(),
  };

  it("renders without crashing with required props", () => {
    render(<SymbolSelector {...defaultProps} />);
    expect(screen.getByRole("button")).toBeInTheDocument();
  });

  it("displays the current symbol", () => {
    render(<SymbolSelector {...defaultProps} />);
    expect(screen.getByText("BTCUSDT")).toBeInTheDocument();
  });

  it("shows the base asset abbreviation", () => {
    render(<SymbolSelector currentSymbol="ETHUSDT" onSymbolChange={jest.fn()} />);
    // baseAsset = "ETH", sliced to first 4 chars
    expect(screen.getByText("ETH")).toBeInTheDocument();
  });

  it("opens dropdown with search input on click", () => {
    render(<SymbolSelector {...defaultProps} />);
    const button = screen.getByRole("button");

    fireEvent.click(button);

    expect(screen.getByPlaceholderText("Search symbols...")).toBeInTheDocument();
  });

  it("shows favorites section when dropdown is open", () => {
    render(<SymbolSelector {...defaultProps} />);
    fireEvent.click(screen.getByRole("button"));

    expect(screen.getByText("Favorites")).toBeInTheDocument();
  });

  it("calls onSymbolChange when a symbol is selected from favorites", async () => {
    const onSymbolChange = jest.fn();
    render(<SymbolSelector currentSymbol="BTCUSDT" onSymbolChange={onSymbolChange} />);

    // Open dropdown
    fireEvent.click(screen.getByRole("button"));

    // Default favorites include ETHUSDT — find its select button
    const ethButtons = screen.getAllByText("ETHUSDT");
    // Click the one inside the dropdown (it's a button child)
    fireEvent.click(ethButtons[0]);

    expect(onSymbolChange).toHaveBeenCalledWith("ETHUSDT");
  });

  it("filters symbols when typing in search input", async () => {
    render(<SymbolSelector {...defaultProps} />);
    fireEvent.click(screen.getByRole("button"));

    await waitFor(() => {
      // Wait for fetch to complete
      expect(global.fetch).toHaveBeenCalled();
    });

    const searchInput = screen.getByPlaceholderText("Search symbols...");
    fireEvent.change(searchInput, { target: { value: "DOGE" } });

    await waitFor(() => {
      expect(screen.getByText("DOGEUSDT")).toBeInTheDocument();
    });
  });

  it("closes dropdown on escape key", () => {
    render(<SymbolSelector {...defaultProps} />);
    fireEvent.click(screen.getByRole("button"));

    expect(screen.getByPlaceholderText("Search symbols...")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByPlaceholderText("Search symbols...")).not.toBeInTheDocument();
  });
});
