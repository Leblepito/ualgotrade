/**
 * Tests for lib/auth.ts
 * Covers: getAccessToken, setAccessToken, signUp, signIn, signOut, postJson, getJson
 */

jest.mock("@/lib/publicEnv", () => ({
  apiBaseUrl: () => "",
}));

import {
  getAccessToken,
  setAccessToken,
  signUp,
  signIn,
  signOut,
  postJson,
  getJson,
} from "@/lib/auth";

// ---------- helpers ----------

function mockFetchResponse(status: number, body: unknown, ok?: boolean) {
  return Promise.resolve({
    ok: ok ?? (status >= 200 && status < 300),
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

// ---------- setup / teardown ----------

beforeEach(() => {
  sessionStorage.clear();
  jest.restoreAllMocks();
  global.fetch = jest.fn();
});

// ---------- getAccessToken ----------

describe("getAccessToken", () => {
  it("returns null when no session flag is set", () => {
    expect(getAccessToken()).toBeNull();
  });

  it('returns "__httponly__" when session flag is set', () => {
    sessionStorage.setItem("fp_signed_in", "1");
    expect(getAccessToken()).toBe("__httponly__");
  });
});

// ---------- setAccessToken ----------

describe("setAccessToken", () => {
  it("sets session flag and dispatches auth-change event", () => {
    const handler = jest.fn();
    window.addEventListener("auth-change", handler);

    setAccessToken("__httponly__");

    expect(sessionStorage.getItem("fp_signed_in")).toBe("1");
    expect(handler).toHaveBeenCalledTimes(1);

    window.removeEventListener("auth-change", handler);
  });

  it("clears session flag when called with null", () => {
    sessionStorage.setItem("fp_signed_in", "1");

    const handler = jest.fn();
    window.addEventListener("auth-change", handler);

    setAccessToken(null);

    expect(sessionStorage.getItem("fp_signed_in")).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);

    window.removeEventListener("auth-change", handler);
  });
});

// ---------- signUp ----------

describe("signUp", () => {
  it("calls fetch with correct payload and sets token on success", async () => {
    const authResult = {
      userId: "u1",
      email: "a@b.com",
      displayName: "Test",
      roles: [],
    };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, authResult));

    const result = await signUp("a@b.com", "pass123", "Test");

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, opts] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe("/api/auth/signup");
    expect(opts.method).toBe("POST");
    expect(result).toEqual(authResult);
    expect(sessionStorage.getItem("fp_signed_in")).toBe("1");
  });

  it("throws with error message on failure", async () => {
    (global.fetch as jest.Mock).mockReturnValue(
      mockFetchResponse(400, { error: "Email already taken" }, false),
    );

    await expect(signUp("a@b.com", "pass123")).rejects.toThrow("Email already taken");
  });
});

// ---------- signIn ----------

describe("signIn", () => {
  it("returns AuthResult on normal sign-in success", async () => {
    const authResult = {
      userId: "u1",
      email: "a@b.com",
      displayName: "Test",
      roles: [],
    };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, authResult));

    const result = await signIn("a@b.com", "pass123");

    expect(result).toEqual(authResult);
    expect(sessionStorage.getItem("fp_signed_in")).toBe("1");
  });

  it("returns requires2FA and tempToken when 2FA is required", async () => {
    const twoFAData = { requires2FA: true, tempToken: "tmp-token-abc" };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, twoFAData));

    const result = await signIn("a@b.com", "pass123");

    expect(result).toEqual({ requires2FA: true, tempToken: "tmp-token-abc" });
    // Should NOT set session flag when 2FA is pending
    expect(sessionStorage.getItem("fp_signed_in")).toBeNull();
  });

  it("throws on failure", async () => {
    (global.fetch as jest.Mock).mockReturnValue(
      mockFetchResponse(401, { error: "Invalid credentials" }, false),
    );

    await expect(signIn("a@b.com", "wrong")).rejects.toThrow("Invalid credentials");
  });
});

// ---------- signOut ----------

describe("signOut", () => {
  it("calls signout endpoint and clears session flag", async () => {
    sessionStorage.setItem("fp_signed_in", "1");
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, {}));

    await signOut();

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe("/api/auth/signout");
    expect(sessionStorage.getItem("fp_signed_in")).toBeNull();
  });
});

// ---------- postJson 401 retry ----------

describe("postJson", () => {
  it("retries after 401 if refresh succeeds", async () => {
    const successBody = { data: "ok" };

    (global.fetch as jest.Mock)
      // First call: original request returns 401
      .mockReturnValueOnce(mockFetchResponse(401, {}, false))
      // Second call: refresh succeeds
      .mockReturnValueOnce(mockFetchResponse(200, {}, true))
      // Third call: retry succeeds
      .mockReturnValueOnce(mockFetchResponse(200, successBody, true));

    const result = await postJson("/api/test", { foo: 1 });

    expect(result).toEqual(successBody);
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it("throws Unauthorized when refresh fails on 401", async () => {
    (global.fetch as jest.Mock)
      .mockReturnValueOnce(mockFetchResponse(401, {}, false))
      .mockReturnValueOnce(mockFetchResponse(401, {}, false)); // refresh fails

    await expect(postJson("/api/test", {})).rejects.toThrow("Unauthorized");
  });
});

// ---------- getJson 401 retry ----------

describe("getJson", () => {
  it("retries after 401 if refresh succeeds", async () => {
    const successBody = { items: [1, 2, 3] };

    (global.fetch as jest.Mock)
      .mockReturnValueOnce(mockFetchResponse(401, {}, false))
      .mockReturnValueOnce(mockFetchResponse(200, {}, true))
      .mockReturnValueOnce(mockFetchResponse(200, successBody, true));

    const result = await getJson("/api/data");

    expect(result).toEqual(successBody);
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it("throws Unauthorized when refresh fails on 401", async () => {
    (global.fetch as jest.Mock)
      .mockReturnValueOnce(mockFetchResponse(401, {}, false))
      .mockReturnValueOnce(mockFetchResponse(401, {}, false));

    await expect(getJson("/api/data")).rejects.toThrow("Unauthorized");
  });
});
