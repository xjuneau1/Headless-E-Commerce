import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { headers as nextHeaders } from "next/headers";

const STORE_HASH = process.env.BIGCOMMERCE_STORE_HASH!;
const ADMIN_TOKEN = process.env.BIGCOMMERCE_ACCESS_TOKEN!;
const JWT_SECRET = process.env.JWT_SECRET!;
const CLIENT_ID = process.env.BIGCOMMERCE_CLIENT_ID!;
const CHANNEL_ID_RAW = process.env.BIGCOMMERCE_CHANNEL_ID;
const CHANNEL_ID = Number(CHANNEL_ID_RAW);

if (!CLIENT_ID) throw new Error("Missing BIGCOMMERCE_CLIENT_ID");
if (!ADMIN_TOKEN) throw new Error("Missing BIGCOMMERCE_ACCESS_TOKEN");
if (!STORE_HASH) throw new Error("Missing BIGCOMMERCE_STORE_HASH");
if (!Number.isFinite(CHANNEL_ID)) throw new Error("Missing/invalid BIGCOMMERCE_CHANNEL_ID");

export const GRAPHQL_ENDPOINT = `https://store-${STORE_HASH}.mybigcommerce.com/graphql`;

async function getAllowedCorsOrigins(): Promise<string[]> {
  // BigCommerce only allows up to 2 items
  // We'll prefer: (1) current request origin, (2) your primary production domain

  const PRIMARY_PROD = "https://shop.atlanticcompressor.com";

  // 1) Try to derive origin from the incoming request host
  // (works on Vercel + dev)
  let runtimeOrigin: string | null = null;
  try {
    const h = await (await import("next/headers")).headers();
    const host = h.get("host"); // e.g. localhost:3000 or yourapp.vercel.app
    if (host) {
      const isLocal = host.startsWith("localhost");
      const proto = isLocal ? "http" : "https";
      runtimeOrigin = `${proto}://${host}`;
    }
  } catch {
    // ignore
  }

  // 2) If Vercel sets VERCEL_URL, use it
  const vercelOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;

  // Build candidates in priority order, then filter & dedupe
  const candidates = [runtimeOrigin, vercelOrigin, PRIMARY_PROD]
    .filter((x): x is string => !!x)
    .map((x) => x.replace(/\/+$/, "")); // remove trailing slash

  // Only allow http for localhost; https for everything else
  const cleaned = candidates.filter((o) => {
    if (o.startsWith("http://localhost")) return true;
    return o.startsWith("https://");
  });

  const unique = Array.from(new Set(cleaned));

  // Return ONLY first 2 (BigCommerce requirement)
  return unique.slice(0, 2);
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
  console.log("BC storefront token env", {
    hasClientId: !!process.env.BIGCOMMERCE_CLIENT_ID,
    hasToken: !!process.env.BIGCOMMERCE_ACCESS_TOKEN,
    storeHash: process.env.BIGCOMMERCE_STORE_HASH,
    channelId: process.env.BIGCOMMERCE_CHANNEL_ID,
  });
  const res = await fetch(
    `https://api.bigcommerce.com/stores/${STORE_HASH}/v3/storefront/api-token`,
    {
      method: "POST",
      headers: {
        "X-Auth-Client": CLIENT_ID,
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
    cache: "no-store",
  });

  // Read ONCE, then parse
  const text = await res.text().catch(() => "");
  let json: any = null;

  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  // If HTTP failed, throw a useful structured error (NOT a generic Error)
  if (!res.ok) {
    console.error("STOREFRONT GRAPHQL HTTP ERROR:", {
      status: res.status,
      statusText: res.statusText,
      body: text?.slice(0, 1000),
    });

    throw {
      code: "STOREFRONT_HTTP_ERROR",
      message: `Storefront GraphQL HTTP error (${res.status})`,
      status: res.status,
      responseText: text?.slice(0, 1000),
      json,
    };
  }

  // If response isn't JSON, throw useful info
  if (!json) {
    console.error("STOREFRONT GRAPHQL BAD JSON:", {
      status: res.status,
      statusText: res.statusText,
      body: text?.slice(0, 1000),
    });

    throw {
      code: "STOREFRONT_BAD_JSON",
      message: "Storefront GraphQL returned non-JSON response",
      status: res.status,
      responseText: text?.slice(0, 1000),
    };
  }

  // ✅ IMPORTANT CHANGE:
  // DO NOT throw on json.errors — routes must handle it (VARIANT_REQUIRED, etc.)
  if (json?.errors?.length) {
    console.warn("STOREFRONT GRAPHQL RETURNED ERRORS:", JSON.stringify(json, null, 2));
  }

  return json as T;
}
