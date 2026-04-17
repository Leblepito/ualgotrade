/**
 * Tests for hooks/useUser.ts
 * Covers: user data, plan gating, role checks, loading states
 */

import { renderHook } from "@testing-library/react";

// Mock dependencies before importing the hook
jest.mock("@/lib/publicEnv", () => ({
  apiBaseUrl: () => "",
}));

jest.mock("@/lib/auth", () => ({
  getAccessToken: jest.fn(),
}));

jest.mock("@/lib/fetcher", () => ({
  fetcher: jest.fn(),
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
      this.name = "ApiError";
    }
  },
}));

jest.mock("swr", () => ({
  __esModule: true,
  default: jest.fn(),
}));

import useSWR from "swr";
import { useUser } from "@/hooks/useUser";
import { getAccessToken } from "@/lib/auth";

const mockUseSWR = useSWR as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (getAccessToken as jest.Mock).mockReturnValue("__httponly__");
});

describe("useUser", () => {
  it("returns isLoading true when SWR is loading", () => {
    mockUseSWR.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: true,
      mutate: jest.fn(),
    });

    const { result } = renderHook(() => useUser());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isLoggedIn).toBe(false);
  });

  it("returns user data when fetched successfully", () => {
    const userData = {
      userId: "u1",
      email: "a@b.com",
      displayName: "Test User",
      roles: ["user"],
      planCode: "free",
      maxIndicators: 3,
      maxBacktestsPerDay: 3,
    };

    mockUseSWR.mockReturnValue({
      data: userData,
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });

    const { result } = renderHook(() => useUser());

    expect(result.current.user).toEqual(userData);
    expect(result.current.isLoggedIn).toBe(true);
    expect(result.current.isError).toBe(false);
  });

  it('planCode defaults to "free" when no user data', () => {
    mockUseSWR.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });

    const { result } = renderHook(() => useUser());

    expect(result.current.planCode).toBe("free");
  });

  it('isPro is true for "pro" plan', () => {
    mockUseSWR.mockReturnValue({
      data: {
        userId: "u1",
        email: "a@b.com",
        displayName: null,
        roles: [],
        planCode: "pro",
        maxIndicators: 10,
        maxBacktestsPerDay: 100,
      },
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });

    const { result } = renderHook(() => useUser());

    expect(result.current.isPro).toBe(true);
    expect(result.current.isPremium).toBe(false);
  });

  it('isPremium is true for "premium" plan (and isPro also true)', () => {
    mockUseSWR.mockReturnValue({
      data: {
        userId: "u1",
        email: "a@b.com",
        displayName: null,
        roles: [],
        planCode: "premium",
        maxIndicators: 50,
        maxBacktestsPerDay: 999,
      },
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });

    const { result } = renderHook(() => useUser());

    expect(result.current.isPremium).toBe(true);
    expect(result.current.isPro).toBe(true);
  });

  it('isAdmin is true when roles include "admin"', () => {
    mockUseSWR.mockReturnValue({
      data: {
        userId: "u1",
        email: "admin@u2algo.com",
        displayName: "Admin",
        roles: ["user", "admin"],
        planCode: "premium",
        maxIndicators: 50,
        maxBacktestsPerDay: 999,
      },
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });

    const { result } = renderHook(() => useUser());

    expect(result.current.isAdmin).toBe(true);
  });

  it("isAdmin is false when roles do not include admin", () => {
    mockUseSWR.mockReturnValue({
      data: {
        userId: "u1",
        email: "a@b.com",
        displayName: null,
        roles: ["user"],
        planCode: "free",
        maxIndicators: 3,
        maxBacktestsPerDay: 3,
      },
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });

    const { result } = renderHook(() => useUser());

    expect(result.current.isAdmin).toBe(false);
  });

  it("passes null key to SWR when not logged in", () => {
    (getAccessToken as jest.Mock).mockReturnValue(null);
    mockUseSWR.mockReturnValue({
      data: undefined,
      error: undefined,
      isLoading: false,
      mutate: jest.fn(),
    });

    renderHook(() => useUser());

    // SWR should be called with null key (no fetch)
    expect(mockUseSWR.mock.calls[0][0]).toBeNull();
  });
});
