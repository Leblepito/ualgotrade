import { render, screen } from "@testing-library/react";
import { Footer } from "@/components/Footer";

jest.mock("next/link", () => {
  function MockLink({ children, href, ...props }: Record<string, unknown>) {
    return <a href={href as string} {...props}>{children as React.ReactNode}</a>;
  }
  MockLink.displayName = "Link";
  return MockLink;
});

jest.mock("next/image", () => {
  function MockImage({ alt }: { src: string; alt: string }) {
    return <span data-testid="mock-image">{alt}</span>;
  }
  MockImage.displayName = "Image";
  return MockImage;
});

jest.mock("lucide-react", () => ({
  Twitter: () => <span>Twitter</span>,
  Instagram: () => <span>Instagram</span>,
  Facebook: () => <span>Facebook</span>,
  Youtube: () => <span>Youtube</span>,
}));

describe("Footer", () => {
  it("renders without crashing", () => {
    const { container } = render(<Footer />);
    expect(container.querySelector("footer")).toBeInTheDocument();
  });

  it("contains brand name and copyright text", () => {
    render(<Footer />);
    expect(screen.getByText("U2ALGO")).toBeInTheDocument();
    const year = new Date().getFullYear();
    expect(
      screen.getByText(`\u00A9 ${year} U2Algo. All rights reserved.`)
    ).toBeInTheDocument();
  });

  it("contains navigation links", () => {
    render(<Footer />);
    expect(screen.getByText("Indicators")).toBeInTheDocument();
    expect(screen.getByText("Backtest")).toBeInTheDocument();
    expect(screen.getByText("Signals")).toBeInTheDocument();
    expect(screen.getByText("Pricing")).toBeInTheDocument();
  });

  it("contains social media links", () => {
    render(<Footer />);
    expect(screen.getByLabelText("Follow u2Algo on X")).toBeInTheDocument();
    expect(screen.getByLabelText("Follow u2Algo on Instagram")).toBeInTheDocument();
    expect(screen.getByLabelText("Follow u2Algo on Facebook")).toBeInTheDocument();
    expect(screen.getByLabelText("Subscribe on YouTube")).toBeInTheDocument();
  });

  it("contains privacy and terms links in bottom bar", () => {
    render(<Footer />);
    const privacyLinks = screen.getAllByText("Privacy Policy");
    const termsLinks = screen.getAllByText("Terms of Service");
    expect(privacyLinks.length).toBeGreaterThanOrEqual(2);
    expect(termsLinks.length).toBeGreaterThanOrEqual(2);
  });
});
