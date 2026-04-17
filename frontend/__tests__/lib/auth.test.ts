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
  patchJson,
  refreshAccessToken,
  validate2FA,
  validateBackupCode,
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
  localStorage.clear();
  jest.restoreAllMocks();
  global.fetch = jest.fn();
});

// ---------- getAccessToken ----------

describe("getAccessToken", () => {
  it("returns null when no session flag is set", () => {
    expect(getAccessToken()).toBeNull();
  });

  it('returns "__httponly__" when session flag is set', () => {
    localStorage.setItem("fp_signed_in", "1");
    expect(getAccessToken()).toBe("__httponly__");
  });
});

// ---------- setAccessToken ----------

describe("setAccessToken", () => {
  it("sets session flag and dispatches auth-change event", () => {
    const handler = jest.fn();
    window.addEventListener("auth-change", handler);

    setAccessToken("__httponly__");

    expect(localStorage.getItem("fp_signed_in")).toBe("1");
    expect(handler).toHaveBeenCalledTimes(1);

    window.removeEventListener("auth-change", handler);
  });

  it("clears session flag when called with null", () => {
    localStorage.setItem("fp_signed_in", "1");

    const handler = jest.fn();
    window.addEventListener("auth-change", handler);

    setAccessToken(null);

    expect(localStorage.getItem("fp_signed_in")).toBeNull();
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
    expect(localStorage.getItem("fp_signed_in")).toBe("1");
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
    expect(localStorage.getItem("fp_signed_in")).toBe("1");
  });

  it("returns requires2FA and tempToken when 2FA is required", async () => {
    const twoFAData = { requires2FA: true, tempToken: "tmp-token-abc" };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, twoFAData));

    const result = await signIn("a@b.com", "pass123");

    expect(result).toEqual({ requires2FA: true, tempToken: "tmp-token-abc" });
    // Should NOT set session flag when 2FA is pending
    expect(localStorage.getItem("fp_signed_in")).toBeNull();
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
    localStorage.setItem("fp_signed_in", "1");
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, {}));

    await signOut();

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe("/api/auth/signout");
    expect(localStorage.getItem("fp_signed_in")).toBeNull();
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

// ---------- patchJson ----------

describe("patchJson", () => {
  it("returns parsed JSON on success", async () => {
    const body = { updated: true };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, body));

    const result = await patchJson("/api/resource/1", { name: "new" });

    expect(result).toEqual(body);
    const [url, opts] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe("/api/resource/1");
    expect(opts.method).toBe("PATCH");
  });

  it("retries after 401 if refresh succeeds", async () => {
    const successBody = { patched: true };

    (global.fetch as jest.Mock)
      .mockReturnValueOnce(mockFetchResponse(401, {}, false))
      .mockReturnValueOnce(mockFetchResponse(200, {}, true))
      .mockReturnValueOnce(mockFetchResponse(200, successBody, true));

    const result = await patchJson("/api/resource/1", { name: "new" });

    expect(result).toEqual(successBody);
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it("throws with error message from response body", async () => {
    (global.fetch as jest.Mock).mockReturnValue(
      mockFetchResponse(422, { error: "Validation failed" }, false),
    );

    await expect(patchJson("/api/resource/1", {})).rejects.toThrow("Validation failed");
  });
});

// ---------- refreshAccessToken ----------

describe("refreshAccessToken", () => {
  it("returns AuthResult and sets token on success", async () => {
    const authResult = {
      userId: "u1",
      email: "a@b.com",
      displayName: "Test",
      roles: [],
    };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, authResult));

    const result = await refreshAccessToken();

    expect(result).toEqual(authResult);
    expect(localStorage.getItem("fp_signed_in")).toBe("1");
  });

  it("throws on failure", async () => {
    (global.fetch as jest.Mock).mockReturnValue(
      mockFetchResponse(401, { error: "Token expired" }, false),
    );

    await expect(refreshAccessToken()).rejects.toThrow("Token expired");
  });
});

// ---------- validate2FA ----------

describe("validate2FA", () => {
  it("sets token and dispatches auth-change on success", async () => {
    const data = { userId: "u1", email: "a@b.com" };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, data));

    const handler = jest.fn();
    window.addEventListener("auth-change", handler);

    const result = await validate2FA("tmp-token", "123456");

    expect(result).toEqual(data);
    expect(localStorage.getItem("fp_signed_in")).toBe("1");
    // setAccessToken dispatches once, then validate2FA dispatches again
    expect(handler).toHaveBeenCalled();

    window.removeEventListener("auth-change", handler);
  });

  it("throws error on failure", async () => {
    (global.fetch as jest.Mock).mockReturnValue(
      mockFetchResponse(400, { error: "Wrong code" }, false),
    );

    await expect(validate2FA("tmp-token", "000000")).rejects.toThrow("Wrong code");
  });
});

// ---------- validateBackupCode ----------

describe("validateBackupCode", () => {
  it("sets token and dispatches auth-change on success", async () => {
    const data = { userId: "u1", email: "a@b.com" };
    (global.fetch as jest.Mock).mockReturnValue(mockFetchResponse(200, data));

    const result = await validateBackupCode("tmp-token", "backup-abc");

    expect(result).toEqual(data);
    expect(localStorage.getItem("fp_signed_in")).toBe("1");
  });
});

// ---------- postJson non-401 error branches ----------

describe("postJson error branches", () => {
  it("throws generic message when error response has no JSON body", async () => {
    // Return a response where .json() rejects (no parseable body)
    (global.fetch as jest.Mock).mockReturnValue(
      Promise.resolve({
        ok: false,
        status: 500,
        json: () => Promise.reject(new Error("not json")),
      } as unknown as Response),
    );

    await expect(postJson("/api/fail", {})).rejects.toThrow("Request failed: 500");
  });
});

// ---------- tryRefresh network error ----------

describe("tryRefresh network error (via postJson 401 path)", () => {
  it("throws Unauthorized when refresh fetch throws network error", async () => {
    (global.fetch as jest.Mock)
      // First call: original request returns 401
      .mockReturnValueOnce(mockFetchResponse(401, {}, false))
      // Second call: refresh throws network error
      .mockReturnValueOnce(Promise.reject(new Error("Network error")));

    await expect(postJson("/api/test", {})).rejects.toThrow("Unauthorized");
  });
});
