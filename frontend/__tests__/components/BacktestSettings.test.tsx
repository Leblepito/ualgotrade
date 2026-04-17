import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import type { IndicatorInfo } from "@/types/backtest";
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
  Button: ({ children, onClick, disabled, className }: { children?: React.ReactNode; onClick?: React.MouseEventHandler; disabled?: boolean; className?: string }) => (
    <button onClick={onClick} disabled={disabled} className={className}>
      {children}
    </button>
  ),
}));

jest.mock("@/components/ui/Input", () => ({
  Input: ({ label, type, value, onChange, ...rest }: { label?: string; type?: string; value?: string | number; onChange?: React.ChangeEventHandler<HTMLInputElement>; [key: string]: unknown }) => (
    <div>
      {label && <label>{label}</label>}
      <input type={type} value={value} onChange={onChange} aria-label={label} {...rest} />
    </div>
  ),
}));

jest.mock("@/components/ui/Select", () => ({
  Select: ({ label, options, value, onChange }: { label?: string; options?: Array<{ value: string; label: string }>; value?: string; onChange?: React.ChangeEventHandler<HTMLSelectElement> }) => (
    <div>
      {label && <label>{label}</label>}
      <select value={value} onChange={onChange} aria-label={label}>
        {options?.map((opt) => (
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

  it("clicking S/R Basic preset calls setFormState", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.click(screen.getByText("S/R Basic"));
    expect(setFormState).toHaveBeenCalled();
  });

  it("locked preset buttons show lock icon and have cursor-not-allowed class", () => {
    // isPaid is false by default (mock returns isPro: false)
    render(<BacktestSettings {...defaultProps} />);

    const ewPreset = screen.getByText(/EW\+SMC Conservative/);
    const btn = ewPreset.closest("button")!;
    expect(btn.className).toContain("cursor-not-allowed");
    expect(btn.title).toBe("Pro/Premium required");
  });

  it("clicking a locked preset does NOT call setFormState", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.click(screen.getByText(/EW\+SMC Conservative/));
    expect(setFormState).not.toHaveBeenCalled();
  });

  it("unlocked preset buttons have cursor-pointer class", () => {
    render(<BacktestSettings {...defaultProps} />);

    const srPreset = screen.getByText("S/R Basic");
    const btn = srPreset.closest("button")!;
    expect(btn.className).toContain("cursor-pointer");
  });

  it("clicking Single Indicator mode button calls setFormState", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.click(screen.getByText("Single Indicator"));
    expect(setFormState).toHaveBeenCalled();
  });

  it("clicking Multi-Indicator Setup button calls setFormState", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.click(screen.getByText("Multi-Indicator Setup"));
    expect(setFormState).toHaveBeenCalled();
  });

  it("single mode highlights the active indicator type button", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      indicatorType: "support-resistance",
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    const srBtn = screen.getByText("Support & Resistance").closest("button")!;
    expect(srBtn.className).toContain("bg-[#00f0ff]/10");

    const ewBtn = screen.getByText("Elliott Wave + SMC").closest("button")!;
    expect(ewBtn.className).toContain("bg-white/[0.02]");
  });

  it("clicking an indicator button calls setFormState (handleIndicatorChange)", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.click(screen.getByText("Elliott Wave + SMC"));
    expect(setFormState).toHaveBeenCalled();
  });

  it("shows strategy buttons for the selected indicator in single mode", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      indicatorType: "support-resistance",
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByText("Bounce")).toBeInTheDocument();
    expect(screen.getByText("Breakout")).toBeInTheDocument();
  });

  it("clicking a strategy button calls setFormState (updateField signalType)", () => {
    const setFormState = jest.fn();
    const formState = {
      ...DEFAULT_FORM_STATE,
      indicatorType: "support-resistance",
    };
    render(<BacktestSettings {...defaultProps} formState={formState} setFormState={setFormState} />);

    fireEvent.click(screen.getByText("Breakout"));
    expect(setFormState).toHaveBeenCalled();
  });

  it("highlights selected strategy in single mode", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      indicatorType: "support-resistance",
      signalType: "bounce",
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    const bounceBtn = screen.getByText("Bounce").closest("button")!;
    expect(bounceBtn.className).toContain("bg-[#00f0ff]/10");

    const breakoutBtn = screen.getByText("Breakout").closest("button")!;
    expect(breakoutBtn.className).toContain("bg-white/[0.02]");
  });

  it("multi mode shows strategy checkboxes and selected count", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
      multiStrategies: [
        { indicatorType: "support-resistance", signalType: "bounce" },
      ],
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByText(/Select Indicators & Algorithms/)).toBeInTheDocument();
    expect(screen.getByText("(1 selected)")).toBeInTheDocument();
  });

  it("multi mode shows confluence mode buttons (AND, OR, THRESHOLD)", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByText("AND")).toBeInTheDocument();
    expect(screen.getByText("OR")).toBeInTheDocument();
    expect(screen.getByText("THRESHOLD")).toBeInTheDocument();
  });

  it("clicking a confluence mode button calls setFormState", () => {
    const setFormState = jest.fn();
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
    };
    render(<BacktestSettings {...defaultProps} formState={formState} setFormState={setFormState} />);

    fireEvent.click(screen.getByText("OR"));
    expect(setFormState).toHaveBeenCalled();
  });

  it("multi mode shows confluence description for AND", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
      confluenceMode: "AND" as const,
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByText("All selected indicators must agree on direction")).toBeInTheDocument();
  });

  it("multi mode THRESHOLD shows min confluence input", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
      confluenceMode: "THRESHOLD" as const,
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByLabelText("Min. Confluence Count")).toBeInTheDocument();
  });

  it("multi mode button text shows 'Select at least 2 strategies' when < 2 selected", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
      multiStrategies: [{ indicatorType: "support-resistance", signalType: "bounce" }],
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByText("Select at least 2 strategies")).toBeInTheDocument();
  });

  it("multi mode button text shows strategy count when >= 2 selected", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
      multiStrategies: [
        { indicatorType: "support-resistance", signalType: "bounce" },
        { indicatorType: "elliott-smc", signalType: "combined" },
      ],
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByText("Run Multi-Indicator Backtest (2 strategies)")).toBeInTheDocument();
  });

  it("multi mode disables run button when less than 2 strategies selected", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
      multiStrategies: [{ indicatorType: "support-resistance", signalType: "bounce" }],
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    const btn = screen.getByText("Select at least 2 strategies").closest("button")!;
    expect(btn).toBeDisabled();
  });

  it("clicking a multi-strategy checkbox calls setFormState (toggleMultiStrategy)", () => {
    const setFormState = jest.fn();
    const formState = {
      ...DEFAULT_FORM_STATE,
      backtestMode: "multi" as const,
    };
    render(<BacktestSettings {...defaultProps} formState={formState} setFormState={setFormState} />);

    fireEvent.click(screen.getByText("Bounce"));
    expect(setFormState).toHaveBeenCalled();
  });

  it("renders trading parameter inputs (Initial Wallet, Stop Loss, Take Profit, fees, position size)", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByLabelText("Initial Wallet (USD)")).toBeInTheDocument();
    expect(screen.getByLabelText("Stop Loss (%)")).toBeInTheDocument();
    expect(screen.getByLabelText("Take Profit (%)")).toBeInTheDocument();
    expect(screen.getByLabelText("Maker Fee (%)")).toBeInTheDocument();
    expect(screen.getByLabelText("Taker Fee (%)")).toBeInTheDocument();
    expect(screen.getByLabelText("Position Size (%)")).toBeInTheDocument();
  });

  it("changing Initial Wallet input calls setFormState", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.change(screen.getByLabelText("Initial Wallet (USD)"), {
      target: { value: "5000" },
    });
    expect(setFormState).toHaveBeenCalled();
  });

  it("changing Stop Loss input calls setFormState", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.change(screen.getByLabelText("Stop Loss (%)"), {
      target: { value: "3" },
    });
    expect(setFormState).toHaveBeenCalled();
  });

  it("renders indicator parameters when an indicator with defaultParameters is selected", () => {
    const formState = {
      ...DEFAULT_FORM_STATE,
      indicatorType: "support-resistance",
    };
    render(<BacktestSettings {...defaultProps} formState={formState} />);

    expect(screen.getByText("Indicator Parameters")).toBeInTheDocument();
    expect(screen.getByLabelText("atr Length")).toBeInTheDocument();
    expect(screen.getByLabelText("multiplicative Factor")).toBeInTheDocument();
  });

  it("changing an indicator parameter input calls setFormState", () => {
    const setFormState = jest.fn();
    const formState = {
      ...DEFAULT_FORM_STATE,
      indicatorType: "support-resistance",
    };
    render(<BacktestSettings {...defaultProps} formState={formState} setFormState={setFormState} />);

    fireEvent.change(screen.getByLabelText("atr Length"), {
      target: { value: "20" },
    });
    expect(setFormState).toHaveBeenCalled();
  });

  it("renders symbol and timeframe selects", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByLabelText("Symbol")).toBeInTheDocument();
    expect(screen.getByLabelText("Timeframe")).toBeInTheDocument();
  });

  it("renders date inputs for start and end date", () => {
    render(<BacktestSettings {...defaultProps} />);

    expect(screen.getByLabelText("Start Date")).toBeInTheDocument();
    expect(screen.getByLabelText("End Date")).toBeInTheDocument();
  });

  it("changing start date calls setFormState", () => {
    const setFormState = jest.fn();
    render(<BacktestSettings {...defaultProps} setFormState={setFormState} />);

    fireEvent.change(screen.getByLabelText("Start Date"), {
      target: { value: "2025-01-01" },
    });
    expect(setFormState).toHaveBeenCalled();
  });

  it("with canRunBacktest=true the run button uses default variant text", () => {
    render(<BacktestSettings {...defaultProps} canRunBacktest={true} />);

    expect(screen.getByText("Run Backtest")).toBeInTheDocument();
    expect(screen.queryByText("Unlock Backtest (Pro/Premium)")).not.toBeInTheDocument();
  });
});
