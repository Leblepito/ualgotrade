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

const mockPostApi = jest.fn();
jest.mock("@/lib/fetcher", () => ({
  postApi: (...args: unknown[]) => mockPostApi(...args),
  ApiError: class extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
      this.name = "ApiError";
    }
  },
}));

beforeEach(() => {
  mockPostApi.mockReset();
});

describe("NewsletterCapture", () => {
  it("renders form with email input and submit button", () => {
    render(<NewsletterCapture />);
    expect(
      screen.getByRole("textbox", { name: "newsletter_placeholder" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "newsletter_submit" })).toBeInTheDocument();
  });

  it("submit with valid email calls postApi", async () => {
    mockPostApi.mockResolvedValueOnce({ success: true });

    render(<NewsletterCapture />);
    const input = screen.getByRole("textbox");
    const button = screen.getByRole("button", { name: "newsletter_submit" });

    fireEvent.change(input, { target: { value: "test@example.com" } });
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockPostApi).toHaveBeenCalledWith("/api/newsletter/subscribe", {
        email: "test@example.com",
        locale: "en",
      });
    });
  });

  it("success shows newsletter_success text", async () => {
    mockPostApi.mockResolvedValueOnce({ success: true });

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
    const { ApiError } = jest.requireMock("@/lib/fetcher");
    mockPostApi.mockRejectedValueOnce(new ApiError(409, "Already subscribed"));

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
    const { ApiError } = jest.requireMock("@/lib/fetcher");
    mockPostApi.mockRejectedValueOnce(new ApiError(500, "internal"));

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

    expect(mockPostApi).not.toHaveBeenCalled();
  });

  it("loading state shows '...' text on button", async () => {
    mockPostApi.mockReturnValueOnce(new Promise(() => {}));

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
    mockPostApi.mockRejectedValueOnce(new Error("Network failure"));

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
