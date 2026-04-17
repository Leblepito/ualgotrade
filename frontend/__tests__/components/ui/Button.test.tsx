import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, type ButtonVariant } from "@/components/ui/Button";

describe("Button", () => {
  it("renders children text", () => {
    render(<Button>Click me</Button>);
    expect(screen.getByRole("button", { name: "Click me" })).toBeInTheDocument();
  });

  it("handles click events", async () => {
    const user = userEvent.setup();
    const handleClick = jest.fn();

    render(<Button onClick={handleClick}>Press</Button>);
    await user.click(screen.getByRole("button", { name: "Press" }));

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it.each<ButtonVariant>(["primary", "secondary", "ghost", "danger", "accent"])(
    "renders %s variant without crashing",
    (variant) => {
      render(<Button variant={variant}>{variant}</Button>);
      expect(screen.getByRole("button", { name: variant })).toBeInTheDocument();
    },
  );

  it("is disabled when disabled prop is true", () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole("button", { name: "Disabled" })).toBeDisabled();
  });

  it("is disabled when loading is true", () => {
    render(<Button loading>Loading</Button>);
    const btn = screen.getByRole("button", { name: "Loading" });
    expect(btn).toBeDisabled();
  });

  it("sets aria-busy when loading", () => {
    render(<Button loading>Busy</Button>);
    const btn = screen.getByRole("button", { name: "Busy" });
    expect(btn).toHaveAttribute("aria-busy", "true");
  });

  it("does not fire click when disabled", async () => {
    const user = userEvent.setup();
    const handleClick = jest.fn();

    render(<Button disabled onClick={handleClick}>No click</Button>);
    await user.click(screen.getByRole("button", { name: "No click" }));

    expect(handleClick).not.toHaveBeenCalled();
  });

  it("renders icon on the left", () => {
    const icon = <span data-testid="left-icon">L</span>;
    render(<Button icon={icon}>With icon</Button>);
    expect(screen.getByTestId("left-icon")).toBeInTheDocument();
  });

  it("renders iconRight on the right", () => {
    const icon = <span data-testid="right-icon">R</span>;
    render(<Button iconRight={icon}>With icon</Button>);
    expect(screen.getByTestId("right-icon")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(<Button className="extra-class">Styled</Button>);
    const btn = screen.getByRole("button", { name: "Styled" });
    expect(btn.className).toContain("extra-class");
  });
});
