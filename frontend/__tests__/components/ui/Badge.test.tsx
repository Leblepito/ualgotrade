import { render, screen } from "@testing-library/react";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

describe("Badge", () => {
  it("renders children text", () => {
    render(<Badge>Active</Badge>);
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("renders as a span element", () => {
    render(<Badge>Status</Badge>);
    const el = screen.getByText("Status");
    expect(el.tagName).toBe("SPAN");
  });

  it.each<BadgeVariant>(["success", "danger", "warning", "info", "neutral", "accent"])(
    "renders %s variant without crashing",
    (variant) => {
      render(<Badge variant={variant}>{variant}</Badge>);
      expect(screen.getByText(variant)).toBeInTheDocument();
    },
  );

  it("renders a dot when dot prop is true", () => {
    const { container } = render(<Badge dot>Dot badge</Badge>);
    // The dot span has aria-hidden="true"
    const dotEl = container.querySelector('[aria-hidden="true"]');
    expect(dotEl).toBeInTheDocument();
  });

  it("does not render a dot by default", () => {
    const { container } = render(<Badge>No dot</Badge>);
    const dotEl = container.querySelector('[aria-hidden="true"]');
    expect(dotEl).not.toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(<Badge className="my-custom-class">Custom</Badge>);
    const el = screen.getByText("Custom");
    expect(el.className).toContain("my-custom-class");
  });

  it("passes through extra HTML attributes", () => {
    render(<Badge data-testid="badge-test">Test</Badge>);
    expect(screen.getByTestId("badge-test")).toBeInTheDocument();
  });
});
