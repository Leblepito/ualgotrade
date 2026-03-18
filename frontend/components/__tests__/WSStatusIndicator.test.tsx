import React from "react";
import { render, screen } from "@testing-library/react";
import WSStatusIndicator from "../WSStatusIndicator";
import type { WSStatus } from "@/hooks/useWebSocket";

describe("WSStatusIndicator", () => {
  it('renders "Live" label for connected status', () => {
    render(<WSStatusIndicator status="connected" />);
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it('renders "Connecting" label for connecting status', () => {
    render(<WSStatusIndicator status="connecting" />);
    expect(screen.getByText("Connecting")).toBeInTheDocument();
  });

  it('renders "Reconnecting" label for reconnecting status', () => {
    render(<WSStatusIndicator status="reconnecting" />);
    expect(screen.getByText("Reconnecting")).toBeInTheDocument();
  });

  it('renders "Offline" label for disconnected status', () => {
    render(<WSStatusIndicator status="disconnected" />);
    expect(screen.getByText("Offline")).toBeInTheDocument();
  });

  it('renders "Error" label for error status', () => {
    render(<WSStatusIndicator status="error" />);
    expect(screen.getByText("Error")).toBeInTheDocument();
  });

  it("has correct aria-label for accessibility", () => {
    render(<WSStatusIndicator status="connected" />);
    expect(screen.getByRole("status")).toHaveAttribute(
      "aria-label",
      "Connection status: Live"
    );
  });

  it("has aria-live polite attribute", () => {
    render(<WSStatusIndicator status="connected" />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });

  it.each<WSStatus>(["connected", "connecting", "reconnecting"])(
    "renders pulse animation span for %s status",
    (status) => {
      const { container } = render(<WSStatusIndicator status={status} />);
      const pingSpan = container.querySelector(".animate-ping");
      expect(pingSpan).toBeInTheDocument();
    }
  );

  it.each<WSStatus>(["disconnected", "error"])(
    "does not render pulse animation span for %s status",
    (status) => {
      const { container } = render(<WSStatusIndicator status={status} />);
      const pingSpan = container.querySelector(".animate-ping");
      expect(pingSpan).not.toBeInTheDocument();
    }
  );
});
