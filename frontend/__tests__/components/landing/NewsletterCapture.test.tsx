import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NewsletterCapture } from "@/components/landing/NewsletterCapture";

jest.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "en",
    setLocale: jest.fn(),
  }),
}));

jest.mock("@/lib/analytics", () => ({
  trackEvent: jest.fn(),
}));

const mockFetch = jest.fn();
beforeAll(() => {
  global.fetch = mockFetch;
});

beforeEach(() => {
  mockFetch.mockReset();
});

describe("NewsletterCapture", () => {
  it("renders form with email input and submit button", () => {
    render(<NewsletterCapture />);
    expect(
      screen.getByRole("textbox", { name: "newsletter_placeholder" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "newsletter_submit" })).toBeInTheDocument();
  });

  it("submit with valid email calls fetch", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    render(<NewsletterCapture />);
    const input = screen.getByRole("textbox");
    const button = screen.getByRole("button", { name: "newsletter_submit" });

    fireEvent.change(input, { target: { value: "test@example.com" } });
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@example.com", locale: "en" }),
      });
    });
  });

  it("success shows newsletter_success text", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    render(<NewsletterCapture />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "test@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "newsletter_submit" }));

    await waitFor(() => {
      expect(screen.getByText("newsletter_success")).toBeInTheDocument();
    });
  });

  it("409 shows newsletter_error_exists text", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error: "exists" }),
    });

    render(<NewsletterCapture />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "dupe@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "newsletter_submit" }));

    await waitFor(() => {
      expect(screen.getByText("newsletter_error_exists")).toBeInTheDocument();
    });
  });

  it("input is required", () => {
    render(<NewsletterCapture />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("required");
  });

  it("renders title and subtitle translation keys", () => {
    render(<NewsletterCapture />);
    expect(screen.getByText("newsletter_title")).toBeInTheDocument();
    expect(screen.getByText("newsletter_subtitle")).toBeInTheDocument();
  });

  it("server error (500) shows generic error message", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: "internal" }),
    });

    render(<NewsletterCapture />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "fail@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "newsletter_submit" }));

    await waitFor(() => {
      expect(screen.getByText("newsletter_error_invalid")).toBeInTheDocument();
    });
  });

  it("empty email (whitespace only) does not submit", async () => {
    render(<NewsletterCapture />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "newsletter_submit" }));

    // fetch should not have been called since trim() yields empty string
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("loading state shows '...' text on button", async () => {
    // Never resolve fetch so we stay in loading state
    mockFetch.mockReturnValueOnce(new Promise(() => {}));

    render(<NewsletterCapture />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "load@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "newsletter_submit" }));

    await waitFor(() => {
      expect(screen.getByRole("button")).toHaveTextContent("...");
    });
  });

  it("network error shows generic error message", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network failure"));

    render(<NewsletterCapture />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "net@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "newsletter_submit" }));

    await waitFor(() => {
      expect(screen.getByText("newsletter_error_invalid")).toBeInTheDocument();
    });
  });
});
