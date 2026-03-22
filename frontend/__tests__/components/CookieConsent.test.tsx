import { render, screen, fireEvent, act } from "@testing-library/react";
import { CookieConsent } from "@/components/CookieConsent";
import { setConsent } from "@/lib/analytics";

jest.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "en",
    setLocale: jest.fn(),
  }),
}));

jest.mock("@/lib/analytics", () => ({
  setConsent: jest.fn(),
  hasConsent: jest.fn(() => false),
}));

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe("CookieConsent", () => {
  it("renders banner when no consent stored", () => {
    render(<CookieConsent />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("cookie_consent_text")).toBeInTheDocument();
  });

  it("does not render when consent already given", () => {
    localStorage.setItem("u2algo_cookie_consent", "accepted");
    render(<CookieConsent />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("accept button calls setConsent(true) and hides banner", () => {
    render(<CookieConsent />);
    const acceptBtn = screen.getByText("cookie_accept");

    fireEvent.click(acceptBtn);

    expect(setConsent).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("decline button calls setConsent(false) and hides banner", () => {
    render(<CookieConsent />);
    const declineBtn = screen.getByText("cookie_decline");

    fireEvent.click(declineBtn);

    expect(setConsent).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows translated text keys", () => {
    render(<CookieConsent />);
    expect(screen.getByText("cookie_consent_text")).toBeInTheDocument();
    expect(screen.getByText("cookie_accept")).toBeInTheDocument();
    expect(screen.getByText("cookie_decline")).toBeInTheDocument();
  });

  it("dispatches storage event on accept", () => {
    const dispatchSpy = jest.spyOn(window, "dispatchEvent");
    render(<CookieConsent />);

    fireEvent.click(screen.getByText("cookie_accept"));

    expect(dispatchSpy).toHaveBeenCalledWith(expect.any(Event));
    dispatchSpy.mockRestore();
  });
});
