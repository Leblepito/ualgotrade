export function apiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";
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
