import { NextResponse } from "next/server";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://www.atlanticcompressor.com",
  "https://shop.atlanticcompressor.com",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

function normalizeOrigin(value: string): string {
  return value.replace(/\/+$/, "").toLowerCase();
}

function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();
  const configured = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.SITE_URL,
    process.env.APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    ...DEFAULT_ALLOWED_ORIGINS,
  ];

  for (const origin of configured) {
    if (origin) {
      allowed.add(normalizeOrigin(origin));
    }
  }

  const host = request.headers.get("host");
  if (host) {
    const proto = host.includes("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
    allowed.add(normalizeOrigin(`${proto}://${host}`));
  }

  return allowed;
}

export function rejectIfDisallowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  if (!origin && !referer) {
    return null;
  }

  const allowed = getAllowedOrigins(request);

  if (origin && !allowed.has(normalizeOrigin(origin))) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }

  if (referer) {
    try {
      const refererOrigin = normalizeOrigin(new URL(referer).origin);
      if (!allowed.has(refererOrigin)) {
        return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid referer" }, { status: 403 });
    }
  }

  return null;
}

export async function parseJsonBody<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function getOptionalSafeString(value: unknown, maxLength = 200): string {
  if (value == null) return "";
  return String(value).trim().slice(0, maxLength);
}

export function getSafeIdentifier(value: unknown, maxLength = 120): string | null {
  const text = getOptionalSafeString(value, maxLength);
  if (!text) return null;
  return /^[A-Za-z0-9:_-]+$/.test(text) ? text : null;
}

export function getPositiveInt(
  value: unknown,
  options: { min?: number; max?: number } = {}
): number | null {
  const { min = 1, max = 999 } = options;
  const num = typeof value === "number" ? value : Number(value);

  if (!Number.isInteger(num) || num < min || num > max) {
    return null;
  }

  return num;
}

export function getNonNegativeInt(value: unknown, max = 999): number | null {
  const num = typeof value === "number" ? value : Number(value);

  if (!Number.isInteger(num) || num < 0 || num > max) {
    return null;
  }

  return num;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
