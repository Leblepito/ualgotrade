export function apiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }
  // Client-side: derive API URL from current hostname when env var is not set
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "http://localhost:8080";
    }
    // Production: api.{domain} (strips www. prefix)
    const bare = host.replace(/^www\./, "");
    return `${window.location.protocol}//api.${bare}`;
  }
  return "http://localhost:8080";
}

export function requirePublicEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `${name} is not set. Set it in frontend/.env.local for local dev (copy from frontend/.env.example), ` +
        `or configure it as an environment variable in your deployment (Railway Variables).`
    );
  }
  return value;
}
