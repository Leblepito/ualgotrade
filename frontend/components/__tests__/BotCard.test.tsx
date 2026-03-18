import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { BotCard, BotCardProps } from "../BotCard";

const defaultProps: BotCardProps = {
  id: "ew-smc",
  name: "EW-SMC Trader",
  description: "Elliott Wave strategy",
  market: "USDT-M Futures",
  icon: "📊",
  status: "running",
  isSelected: false,
  isAdmin: false,
  onSelect: jest.fn(),
  onToggle: jest.fn(),
};

function renderCard(overrides: Partial<BotCardProps> = {}) {
  const props = { ...defaultProps, onSelect: jest.fn(), onToggle: jest.fn(), ...overrides };
  const result = render(<BotCard {...props} />);
  return { ...result, props };
}

describe("BotCard", () => {
  it("renders bot name, market, and description", () => {
    renderCard();
    expect(screen.getByText("EW-SMC Trader")).toBeInTheDocument();
    expect(screen.getByText("USDT-M Futures")).toBeInTheDocument();
    expect(screen.getByText("Elliott Wave strategy")).toBeInTheDocument();
  });

  it('shows "Running" status label', () => {
    renderCard({ status: "running" });
    expect(screen.getByText("Running")).toBeInTheDocument();
  });

  it('shows "Stopped" status label', () => {
    renderCard({ status: "stopped" });
    expect(screen.getByText("Stopped")).toBeInTheDocument();
  });

  it('shows "Error" status label', () => {
    renderCard({ status: "error" });
    expect(screen.getByText("Error")).toBeInTheDocument();
  });

  it('shows "Loading" status label', () => {
    renderCard({ status: "loading" });
    expect(screen.getByText("Loading")).toBeInTheDocument();
  });

  it("shows positive PnL with + prefix", () => {
    renderCard({ totalPnl: 123.45, totalPnlPct: 5.5 });
    expect(screen.getByText(/\+123\.45/)).toBeInTheDocument();
  });

  it("shows negative PnL without + prefix", () => {
    renderCard({ totalPnl: -50.0 });
    expect(screen.getByText(/-50\.00/)).toBeInTheDocument();
  });

  it('shows "—" when totalPnl is undefined', () => {
    renderCard({ totalPnl: undefined });
    const pnlCells = screen.getAllByText("—");
    expect(pnlCells.length).toBeGreaterThan(0);
  });

  it("calls onSelect when card is clicked", () => {
    const { container, props } = renderCard();
    // BotCard outer element is a <button>; use container.firstChild to avoid nested-button ambiguity
    fireEvent.click(container.firstChild as HTMLElement);
    expect(props.onSelect).toHaveBeenCalledTimes(1);
  });

  it("shows Stop button for admin when running", () => {
    renderCard({ isAdmin: true, status: "running" });
    expect(screen.getByText("Stop")).toBeInTheDocument();
  });

  it("shows Start button for admin when stopped", () => {
    renderCard({ isAdmin: true, status: "stopped" });
    expect(screen.getByText("Start")).toBeInTheDocument();
  });

  it("Stop button calls onToggle and does not propagate to onSelect", () => {
    const { props } = renderCard({ isAdmin: true, status: "running" });
    // Find by visible text to avoid nested-button getByRole ambiguity
    const stopBtn = screen.getByText("Stop");
    fireEvent.click(stopBtn);
    expect(props.onToggle).toHaveBeenCalledTimes(1);
    expect(props.onSelect).toHaveBeenCalledTimes(0);
  });

  it("does not show admin toggle buttons for non-admin users", () => {
    renderCard({ isAdmin: false, status: "running" });
    expect(screen.queryByText("Stop")).not.toBeInTheDocument();
    expect(screen.queryByText("Start")).not.toBeInTheDocument();
  });
});
