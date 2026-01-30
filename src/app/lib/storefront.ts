import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { headers as nextHeaders } from "next/headers";

const STORE_HASH = process.env.BIGCOMMERCE_STORE_HASH!;
const ADMIN_TOKEN = process.env.BIGCOMMERCE_ACCESS_TOKEN!;
const JWT_SECRET = process.env.JWT_SECRET!;

// IMPORTANT: must be a real numeric channel id
const CHANNEL_ID_RAW = process.env.BIGCOMMERCE_CHANNEL_ID;
const CHANNEL_ID = Number(CHANNEL_ID_RAW);

export const GRAPHQL_ENDPOINT = `https://store-${STORE_HASH}.mybigcommerce.com/graphql`;

async function getAllowedCorsOrigins(): Promise<string[]> {
  const hardcoded = [
    "https://shop.atlanticcompressor.com",
    "https://atlanticcompressor.com",
    "https://atlanticcompressor.mybigcommerce.com",
    "https://test-commerce-x6.mybigcommerce.com",
  ];

  const vercelUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : null;

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || null;

  // ✅ Next.js App Router safe
  let runtimeHost: string | null = null;
  try {
    const h = await nextHeaders();
    const host = h.get("host");
    if (host) runtimeHost = `https://${host}`;
  } catch {}

  const all = [vercelUrl, baseUrl, runtimeHost, ...hardcoded].filter(
    (x): x is string => !!x && x.startsWith("http")
  );

  return Array.from(new Set(all));
}


// --- Keep this name if your routes already use it ---
export async function getOptionalCustomerIdFromAuthCookie(): Promise<number | undefined> {
  const cookieStore = await cookies();
  const authToken = cookieStore.get("auth_token")?.value;
  if (!authToken) return undefined;

  try {
    const payload: any = jwt.verify(authToken, JWT_SECRET);
    const id = payload?.bcCustomerId;
    return id ? Number(id) : undefined;
  } catch {
    return undefined;
  }
}

// --- Drop-in replacement ---
export async function createStorefrontToken(customerId?: number): Promise<string> {
  if (!STORE_HASH) throw new Error("Missing BIGCOMMERCE_STORE_HASH");
  if (!ADMIN_TOKEN) throw new Error("Missing BIGCOMMERCE_ACCESS_TOKEN");
  if (!CHANNEL_ID_RAW || !Number.isFinite(CHANNEL_ID) || CHANNEL_ID <= 0) {
    throw new Error(
      `Invalid BIGCOMMERCE_CHANNEL_ID: "${CHANNEL_ID_RAW}". Must be a valid numeric channel id.`
    );
  }

  const allowed_cors_origins = await getAllowedCorsOrigins();

  const res = await fetch(
    `https://api.bigcommerce.com/stores/${STORE_HASH}/v3/storefront/api-token`,
    {
      method: "POST",
      headers: {
        "X-Auth-Token": ADMIN_TOKEN,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        channel_id: CHANNEL_ID,
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24,
        allowed_cors_origins, // recommended for custom domains :contentReference[oaicite:2]{index=2}
        ...(customerId ? { customer_id: customerId } : {}),
      }),
    }
  );

  const json = await res.json().catch(() => null);

  // token might be returned as { data: { token } } or { token } :contentReference[oaicite:3]{index=3}
  const token = json?.data?.token ?? json?.token ?? null;

  if (!res.ok || !token) {
    console.error("STOREFRONT TOKEN ERROR:", {
      status: res.status,
      statusText: res.statusText,
      channel_id: CHANNEL_ID,
      allowed_cors_origins,
      body: json,
    });

    // This is the #1 cause: missing "Manage Storefront API Tokens" scope :contentReference[oaicite:4]{index=4}
    throw new Error(`Failed to create storefront token (HTTP ${res.status})`);
  }

  return String(token);
}

// --- Keep this name if your routes already use it ---
export async function getOrCreateStorefrontToken(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get("storefront_token")?.value;
  if (existing) return existing;

  const customerId = await getOptionalCustomerIdFromAuthCookie();
  const token = await createStorefrontToken(customerId);

  cookieStore.set("storefront_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return token;
}

export async function storefrontGraphQL<T = any>(
  query: string,
  variables?: Record<string, any>
): Promise<T> {
  const token = await getOrCreateStorefrontToken();

  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json().catch(() => null);

  if (!res.ok || json?.errors) {
    console.error("STOREFRONT GRAPHQL ERROR:", JSON.stringify(json, null, 2));
    throw new Error("Storefront GraphQL request failed");
  }

  return json as T;
}
