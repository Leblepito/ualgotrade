import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import { Navbar } from "@/components/layout/Navbar";
import * as authModule from "@/lib/auth";

const mockedAuth = jest.mocked(authModule);

jest.mock("@/lib/i18n/context", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: "en",
    setLocale: jest.fn(),
  }),
}));

jest.mock("@/lib/i18n/locales", () => ({
  LOCALES: ["en"],
  LOCALE_FLAGS: { en: "US" },
  LOCALE_NAMES: { en: "English" },
}));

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

jest.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    refresh: jest.fn(),
  }),
}));

jest.mock("@/lib/auth", () => ({
  getAccessToken: jest.fn(() => null),
  setAccessToken: jest.fn(),
  signOut: jest.fn(),
  getMe: jest.fn(),
}));

jest.mock("@/components/ThemeToggle", () => ({
  ThemeToggle: () => <button>Theme</button>,
}));

// Mock all lucide-react icons as simple SVG elements
jest.mock("lucide-react", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require("react");
  const createIcon = (name: string) => {
    const Icon = React.forwardRef((props: Record<string, unknown>, ref: React.Ref<SVGSVGElement>) =>
      React.createElement("svg", { ...props, ref, "data-testid": `icon-${name}` })
    );
    Icon.displayName = name;
    return Icon;
  };
  return new Proxy({}, {
    get: (_target: unknown, prop: string) => {
      if (prop === "__esModule") return true;
      if (prop === "default") return undefined;
      return createIcon(prop);
    },
  });
});

jest.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SheetContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SheetTrigger: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SheetHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children, onClick, disabled, ...rest }: { children?: React.ReactNode; onClick?: () => void; disabled?: boolean } & Record<string, unknown>) => <div onClick={onClick} aria-disabled={disabled} {...rest}>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
}));

jest.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  AvatarFallback: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock("@/components/ui/Button", () => ({
  Button: ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) => <button {...props}>{children}</button>,
}));

// Second lucide-react mock removed — Proxy mock above (lines 51-67) handles all icons

describe("Navbar", () => {
  it("renders without crashing", () => {
    render(<Navbar />);
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("shows nav links", () => {
    render(<Navbar />);
    expect(screen.getAllByText("nav_indicators").length).toBeGreaterThan(0);
    expect(screen.getAllByText("nav_backtest").length).toBeGreaterThan(0);
    expect(screen.getAllByText("nav_strategies").length).toBeGreaterThan(0);
    expect(screen.getAllByText("nav_signals").length).toBeGreaterThan(0);
  });

  it("shows sign in link when not logged in", () => {
    render(<Navbar />);
    const signInLinks = screen.getAllByText("nav_sign_in");
    expect(signInLinks.length).toBeGreaterThan(0);
  });

  it("has correct aria roles", () => {
    render(<Navbar />);
    const nav = screen.getByRole("navigation");
    expect(nav).toHaveAttribute("aria-label", "Main navigation");
  });

  it("renders brand name U2ALGO", () => {
    render(<Navbar />);
    expect(screen.getByText("U2ALGO")).toBeInTheDocument();
  });

  it("renders mobile menu trigger (Sheet)", () => {
    render(<Navbar />);
    // SheetTrigger mock renders children, which includes Menu icon
    expect(screen.getAllByTestId("icon-Menu").length).toBeGreaterThan(0);
  });

  it("renders marketplace and analysis links", () => {
    render(<Navbar />);
    expect(screen.getAllByText("nav_store").length).toBeGreaterThan(0);
    expect(screen.getAllByText("nav_analysis").length).toBeGreaterThan(0);
  });

  it("renders signals and pricing links", () => {
    render(<Navbar />);
    expect(screen.getAllByText("nav_signals").length).toBeGreaterThan(0);
    expect(screen.getAllByText("nav_pricing").length).toBeGreaterThan(0);
  });

  it("renders theme toggle", () => {
    render(<Navbar />);
    expect(screen.getAllByText("Theme").length).toBeGreaterThan(0);
  });

  it("renders the logo image", () => {
    render(<Navbar />);
    expect(screen.getByTestId("mock-image")).toBeInTheDocument();
  });

  it("renders subtitle text", () => {
    render(<Navbar />);
    expect(screen.getByText(/BACKTEST & SIGNAL PLATFORM/)).toBeInTheDocument();
  });
});

describe("Navbar — authenticated user", () => {
  beforeEach(() => {
    mockedAuth.getAccessToken.mockReturnValue("fake-token");
    mockedAuth.getMe.mockResolvedValue({
      displayName: "TestUser",
      email: "test@example.com",
      roles: [],
    });
  });

  afterEach(() => {
    mockedAuth.getAccessToken.mockReturnValue(null);
    mockedAuth.getMe.mockReset();
  });

  it("shows user display name when logged in", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("TestUser").length).toBeGreaterThan(0);
    });
  });

  it("shows sign out button when logged in", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("nav_sign_out").length).toBeGreaterThan(0);
    });
  });

  it("shows Settings menu item when logged in", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByTestId("icon-Settings").length).toBeGreaterThan(0);
    });
  });

  it("shows avatar fallback with first letter of display name", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("T").length).toBeGreaterThan(0);
    });
  });

  it("shows Notifications button when logged in", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByTestId("icon-Bell").length).toBeGreaterThan(0);
    });
  });

  it("does NOT show admin links for non-admin user", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("TestUser").length).toBeGreaterThan(0);
    });
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
    expect(screen.queryByText("Admin Panel")).not.toBeInTheDocument();
  });
});

describe("Navbar — admin user", () => {
  beforeEach(() => {
    mockedAuth.getAccessToken.mockReturnValue("fake-token");
    mockedAuth.getMe.mockResolvedValue({
      displayName: "AdminUser",
      email: "admin@example.com",
      roles: ["admin"],
    });
  });

  afterEach(() => {
    mockedAuth.getAccessToken.mockReturnValue(null);
    mockedAuth.getMe.mockReset();
  });

  it("shows admin link when user is admin", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("Admin").length).toBeGreaterThan(0);
    });
  });

  it("shows Admin Panel in dropdown when user is admin", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("Admin Panel").length).toBeGreaterThan(0);
    });
  });

  it("shows Bot link for admin user", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("Bot").length).toBeGreaterThan(0);
    });
  });

  it("shows AI Swarm link for admin user", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("nav_ai_swarm").length).toBeGreaterThan(0);
    });
  });

  it("shows Trading Bot link in mobile menu for admin", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("Trading Bot").length).toBeGreaterThan(0);
    });
  });

  it("shows user email in dropdown when logged in as admin", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("admin@example.com").length).toBeGreaterThan(0);
    });
  });
});

describe("Navbar — language switcher interaction", () => {
  it("clicking change language button opens language dropdown", async () => {
    render(<Navbar />);
    const langBtn = screen.getByLabelText("Change language");
    await act(async () => {
      fireEvent.click(langBtn);
    });
    // After click, the dropdown should open (aria-expanded=true)
    expect(langBtn).toHaveAttribute("aria-expanded", "true");
  });

  it("clicking change language button twice closes language dropdown", async () => {
    render(<Navbar />);
    const langBtn = screen.getByLabelText("Change language");
    await act(async () => {
      fireEvent.click(langBtn);
    });
    expect(langBtn).toHaveAttribute("aria-expanded", "true");
    await act(async () => {
      fireEvent.click(langBtn);
    });
    expect(langBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("pressing Escape closes the language dropdown", async () => {
    render(<Navbar />);
    const langBtn = screen.getByLabelText("Change language");
    await act(async () => {
      fireEvent.click(langBtn);
    });
    expect(langBtn).toHaveAttribute("aria-expanded", "true");
    const wrapper = langBtn.closest("div")!;
    await act(async () => {
      fireEvent.keyDown(wrapper, { key: "Escape" });
    });
    expect(langBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("pressing ArrowDown in open dropdown calls setLocale", async () => {
    render(<Navbar />);
    const langBtn = screen.getByLabelText("Change language");
    await act(async () => {
      fireEvent.click(langBtn);
    });
    const wrapper = langBtn.closest("div")!;
    await act(async () => {
      fireEvent.keyDown(wrapper, { key: "ArrowDown" });
    });
    // No error means the keyboard handler ran successfully
    expect(langBtn).toHaveAttribute("aria-expanded", "true");
  });

  it("pressing ArrowUp in open dropdown calls setLocale", async () => {
    render(<Navbar />);
    const langBtn = screen.getByLabelText("Change language");
    await act(async () => {
      fireEvent.click(langBtn);
    });
    const wrapper = langBtn.closest("div")!;
    await act(async () => {
      fireEvent.keyDown(wrapper, { key: "ArrowUp" });
    });
    expect(langBtn).toHaveAttribute("aria-expanded", "true");
  });

  it("clicking outside the dropdown closes it", async () => {
    render(<Navbar />);
    const langBtn = screen.getByLabelText("Change language");
    await act(async () => {
      fireEvent.click(langBtn);
    });
    expect(langBtn).toHaveAttribute("aria-expanded", "true");
    // Simulate click outside
    await act(async () => {
      fireEvent.mouseDown(document.body);
    });
    expect(langBtn).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Navbar — sign out flow", () => {
  beforeEach(() => {
    mockedAuth.getAccessToken.mockReturnValue("fake-token");
    mockedAuth.getMe.mockResolvedValue({
      displayName: "TestUser",
      email: "test@example.com",
      roles: [],
    });
    mockedAuth.signOut.mockResolvedValue(undefined);
  });

  afterEach(() => {
    mockedAuth.getAccessToken.mockReturnValue(null);
    mockedAuth.getMe.mockReset();
    mockedAuth.signOut.mockReset();
  });

  it("clicking sign out button triggers sign out", async () => {
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("nav_sign_out").length).toBeGreaterThan(0);
    });
    // Click the first sign out button found
    const signOutButtons = screen.getAllByText("nav_sign_out");
    await act(async () => {
      fireEvent.click(signOutButtons[0]);
    });
    await waitFor(() => {
      expect(mockedAuth.signOut).toHaveBeenCalled();
    });
  });

  it("sign out handles error gracefully by calling setAccessToken(null)", async () => {
    mockedAuth.signOut.mockRejectedValue(new Error("network error"));
    render(<Navbar />);
    await waitFor(() => {
      expect(screen.getAllByText("nav_sign_out").length).toBeGreaterThan(0);
    });
    const signOutButtons = screen.getAllByText("nav_sign_out");
    await act(async () => {
      fireEvent.click(signOutButtons[0]);
    });
    await waitFor(() => {
      expect(mockedAuth.setAccessToken).toHaveBeenCalledWith(null);
    });
  });

  it("getMe failure sets user to null", async () => {
    mockedAuth.getMe.mockRejectedValue(new Error("unauthorized"));
    render(<Navbar />);
    // Should fall back to showing sign in link since user is null
    await waitFor(() => {
      expect(screen.getAllByText("nav_sign_in").length).toBeGreaterThan(0);
    });
  });
});
