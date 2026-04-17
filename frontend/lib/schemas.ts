import { z } from "zod";

// ── Auth Schemas ────────────────────────────────────────

export const signUpSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z
    .string()
    .min(12, "Minimum 12 characters")
    .max(128, "Maximum 128 characters")
    .regex(/[a-z]/, "Must include a lowercase letter")
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/\d/, "Must include a digit")
    .regex(/[^a-zA-Z0-9]/, "Must include a special character"),
  displayName: z.string().max(50).optional(),
});

export const signInSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(1, "Password is required"),
});

export type SignUpValues = z.infer<typeof signUpSchema>;
export type SignInValues = z.infer<typeof signInSchema>;

// ── Alert Schemas ───────────────────────────────────────

export const priceAlertSchema = z.object({
  symbol: z.string().min(1, "Symbol required"),
  targetPrice: z.number().positive("Must be positive"),
  direction: z.enum(["above", "below"]),
  frequency: z.enum(["once", "repeating"]),
});

export type PriceAlertValues = z.infer<typeof priceAlertSchema>;

// ── Backtest Schema ─────────────────────────────────────

export const backtestSchema = z.object({
  symbol: z.string().min(1, "Symbol required"),
  timeframe: z.string().min(1, "Timeframe required"),
  strategy: z.string().min(1, "Strategy required"),
  startDate: z.string().min(1, "Start date required"),
  endDate: z.string().min(1, "End date required"),
  initialBalance: z.number().min(100, "Minimum $100").max(10_000_000, "Maximum $10M"),
});

export type BacktestValues = z.infer<typeof backtestSchema>;

// ── Settings Schema ─────────────────────────────────────

export const displayNameSchema = z.object({
  displayName: z.string().min(1, "Display name required").max(50, "Maximum 50 characters"),
});

export type DisplayNameValues = z.infer<typeof displayNameSchema>;
