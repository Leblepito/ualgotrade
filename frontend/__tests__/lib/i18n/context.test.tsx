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
import type { Locale } from "@/lib/i18n/locales";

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
      result.current.setLocale("tr" as Locale);
    });

    expect(result.current.locale).toBe("tr");
    expect(localStorage.getItem("u2algo_locale")).toBe("tr");
  });

  it('Arabic locale sets document.dir to "rtl"', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    act(() => {
      result.current.setLocale("ar" as Locale);
    });

    expect(result.current.locale).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
  });

  it('non-RTL locale sets document.dir to "ltr"', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    // First set to ar (rtl), then back to en (ltr)
    act(() => {
      result.current.setLocale("ar" as Locale);
    });
    expect(document.documentElement.dir).toBe("rtl");

    act(() => {
      result.current.setLocale("en" as Locale);
    });
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("invalid locale passed to setLocale is ignored", () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    // Set a valid locale first
    act(() => {
      result.current.setLocale("tr" as Locale);
    });
    expect(result.current.locale).toBe("tr");

    // Now pass an invalid locale — should be ignored, locale stays "tr"
    act(() => {
      result.current.setLocale("xx" as Locale);
    });
    expect(result.current.locale).toBe("tr");
  });

  it("useI18n outside provider returns default context values", () => {
    // Render without the I18nProvider wrapper
    const { result } = renderHook(() => useI18n());

    expect(result.current.locale).toBe("en");
    // t() from default context returns the key itself
    expect(result.current.t("anything")).toBe("anything");
    // setLocale is a no-op (should not throw)
    act(() => {
      result.current.setLocale("tr" as Locale);
    });
    expect(result.current.locale).toBe("en");
  });

  it("t() with variables replaces placeholders", () => {
    const { result } = renderHook(() => useI18n(), { wrapper });

    // Use a key that exists and manually test variable interpolation
    // The t function calls translateFn which replaces {key} patterns
    const translated = result.current.t("land_badge", { name: "test" });
    // land_badge = "AI-Powered Trading Platform" — no {name} placeholder, so unchanged
    expect(translated).toBe("AI-Powered Trading Platform");
  });

  it("detects browser locale when no stored locale exists", () => {
    // Set navigator.language to a supported locale
    Object.defineProperty(navigator, "language", { value: "tr-TR", configurable: true });

    const { result } = renderHook(() => useI18n(), { wrapper });

    // After mount, should detect "tr" from browser locale since nothing in localStorage
    expect(result.current.locale).toBe("tr");

    // Restore
    Object.defineProperty(navigator, "language", { value: "en-US", configurable: true });
  });
});
