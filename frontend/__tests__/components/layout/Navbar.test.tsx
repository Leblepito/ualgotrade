import { render, screen } from "@testing-library/react";
import { Navbar } from "@/components/layout/Navbar";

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
  return ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  );
});

jest.mock("next/image", () => {
  return ({ src, alt, ...props }: any) => <img src={src} alt={alt} />;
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

jest.mock("@/hooks/useCoinBalance", () => ({
  useCoinBalance: () => ({ data: null }),
}));

jest.mock("@/components/ThemeToggle", () => ({
  ThemeToggle: () => <button>Theme</button>,
}));

jest.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children }: any) => <div>{children}</div>,
  SheetContent: ({ children }: any) => <div>{children}</div>,
  SheetTrigger: ({ children }: any) => <div>{children}</div>,
  SheetHeader: ({ children }: any) => <div>{children}</div>,
  SheetTitle: ({ children }: any) => <div>{children}</div>,
}));

jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
  DropdownMenuItem: ({ children }: any) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: any) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
}));

jest.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children }: any) => <div>{children}</div>,
  AvatarFallback: ({ children }: any) => <div>{children}</div>,
}));

jest.mock("@/components/ui/Button", () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

jest.mock("lucide-react", () => ({
  Menu: () => <span>Menu</span>,
  X: () => <span>X</span>,
  LogOut: () => <span>LogOut</span>,
  Settings: () => <span>Settings</span>,
  User: () => <span>User</span>,
  Bell: () => <span>Bell</span>,
  ShieldCheck: () => <span>ShieldCheck</span>,
  Coins: () => <span>Coins</span>,
}));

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
    expect(screen.getAllByText("nav_education").length).toBeGreaterThan(0);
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
});
