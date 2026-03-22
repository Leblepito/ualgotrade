/**
 * Tests for lib/i18n/context.tsx
 * Covers: I18nProvider, useI18n hook — locale management, translation, RTL
 */

import React from "react";
import { renderHook, act } from "@testing-library/react";

jest.mock("@/lib/publicEnv", () => ({
  apiBaseUrl: () => "",
}));

// Prevent real API calls from syncLocaleWithBackend
beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
  localStorage.clear();
  document.documentElement.lang = "";
  document.documentElement.dir = "";
});

afterEach(() => {
  jest.restoreAllMocks();
});

import { I18nProvider, useI18n } from "@/lib/i18n/context";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <I18nProvider>{children}</I18nProvider>
);

describe("useI18n", () => {
  it('default locale is "en"', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    // Before the useEffect fires, locale is DEFAULT_LOCALE = "en"
    expect(result.current.locale).toBe("en");
  });

  it("t() returns translation for a known key", () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    // "nav_sign_in" is defined in translations.en
    const translated = result.current.t("nav_sign_in");
    expect(translated).toBe("Sign In");
  });

  it("t() returns the key itself for an unknown key", () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    const unknownKey = "this_key_does_not_exist_xyz";
    expect(result.current.t(unknownKey)).toBe(unknownKey);
  });

  it("setLocale changes locale", () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    act(() => {
      result.current.setLocale("tr" as any);
    });

    expect(result.current.locale).toBe("tr");
    expect(localStorage.getItem("u2algo_locale")).toBe("tr");
  });

  it('Arabic locale sets document.dir to "rtl"', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    act(() => {
      result.current.setLocale("ar" as any);
    });

    expect(result.current.locale).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
  });

  it('non-RTL locale sets document.dir to "ltr"', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    // First set to ar (rtl), then back to en (ltr)
    act(() => {
      result.current.setLocale("ar" as any);
    });
    expect(document.documentElement.dir).toBe("rtl");

    act(() => {
      result.current.setLocale("en" as any);
    });
    expect(document.documentElement.dir).toBe("ltr");
  });
});
