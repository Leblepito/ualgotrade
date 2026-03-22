import { render, screen, fireEvent } from "@testing-library/react";
import type { BacktestFormState, IndicatorInfo } from "@/types/backtest";
import { DEFAULT_FORM_STATE } from "@/types/backtest";

jest.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "en",
    setLocale: jest.fn(),
  }),
}));

jest.mock("@/hooks/useUser", () => ({
  useUser: () => ({
    user: null,
    isPro: false,
    isPremium: false,
    planCode: "free",
    isLoading: false,
    isLoggedIn: false,
    isAdmin: false,
    mutate: jest.fn(),
  }),
}));

jest.mock("@/lib/fetcher", () => ({
  fetcher: jest.fn(() => Promise.resolve([])),
}));

// Mock UI components to avoid ESM issues with lucide-react and @base-ui
jest.mock("@/components/ui/Button", () => ({
  Button: ({ children, onClick, disabled, className }: any) => (
    <button onClick={onClick} disabled={disabled} className={className}>
      {children}
    </button>
  ),
}));

jest.mock("@/components/ui/Input", () => ({
  Input: ({ label, type, value, onChange, ...rest }: any) => (
    <div>
      {label && <label>{label}</label>}
      <input type={type} value={value} onChange={onChange} aria-label={label} {...rest} />
    </div>
  ),
}));

jest.mock("@/components/ui/Select", () => ({
  Select: ({ label, options, value, onChange }: any) => (
    <div>
      {label && <label>{label}</label>}
      <select value={value} onChange={onChange} aria-label={label}>
        {options?.map((opt: any) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  ),
}));

// Import after mocks
import { BacktestSettings } from "@/components/BacktestSettings";

const mockStrategies: IndicatorInfo[] = [
  {
    id: "support-resistance",
    name: "Support & Resistance",
    strategies: [
      { id: "bounce", name: "Bounce", description: "Trade bounces off S/R levels" },
      { id: "breakout", name: "Breakout", description: "Trade breakouts through S/R" },
    ],
    defaultParameters: { atrLength: 14, multiplicativeFactor: 2.0 },
  },
  {
    id: "elliott-smc",
    name: "Elliott Wave + SMC",
    strategies: [
      { id: "combined", name: "Combined", description: "EW + SMC confluence" },
    ],
    defaultParameters: { length1: 4, minConfidence: 0.65 },
  },
];

describe("BacktestSettings", () => {
  const defaultProps = {
    formState: { ...DEFAULT_FORM_STATE },
    setFormState: jest.fn(),
    onRunBacktest: jest.fn(),
    isLoading: false,
    strategies: mockStrategies,
    setStrategies: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders without crashing with required props", () => {
    render(<BacktestSettings {...defaultProps} />);
    expect(screen.getByText("Backtest Settings")).toBeInTheDocument();
  });

  it("shows form sections: presets, mode toggle, and trading parameters", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByText("Quick Presets")).toBeInTheDocument();
    expect(screen.getByText("Backtest Mode")).toBeInTheDocument();
    expect(screen.getByText("Trading Parameters")).toBeInTheDocument();
  });

  it("renders preset buttons", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByText(/S\/R Basic/)).toBeInTheDocument();
    expect(screen.getByText(/EW\+SMC Conservative/)).toBeInTheDocument();
    expect(screen.getByText(/Pure SMC Aggressive/)).toBeInTheDocument();
  });

  it("shows run backtest button", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByText("Run Backtest")).toBeInTheDocument();
  });

  it("calls onRunBacktest when button is clicked", () => {
    const onRunBacktest = jest.fn();
    render(<BacktestSettings {...defaultProps} onRunBacktest={onRunBacktest} />);

    fireEvent.click(screen.getByText("Run Backtest"));
    expect(onRunBacktest).toHaveBeenCalledTimes(1);
  });

  it("shows unlock text when canRunBacktest is false", () => {
    render(<BacktestSettings {...defaultProps} canRunBacktest={false} />);

    expect(screen.getByText("Unlock Backtest (Pro/Premium)")).toBeInTheDocument();
  });

  it("shows backtest limit text when provided", () => {
    render(<BacktestSettings {...defaultProps} backtestLimitText="2/3 backtests used" />);

    expect(screen.getByText("2/3 backtests used")).toBeInTheDocument();
  });

  it("renders mode toggle buttons for single and multi", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByText("Single Indicator")).toBeInTheDocument();
    expect(screen.getByText("Multi-Indicator Setup")).toBeInTheDocument();
  });

  it("shows indicator list in single mode", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByText("Support & Resistance")).toBeInTheDocument();
    expect(screen.getByText("Elliott Wave + SMC")).toBeInTheDocument();
  });

  it("disables run button when loading", () => {
    render(<BacktestSettings {...defaultProps} isLoading={true} />);

    const button = screen.getByText("Run Backtest");
    expect(button.closest("button")).toBeDisabled();
  });
});
