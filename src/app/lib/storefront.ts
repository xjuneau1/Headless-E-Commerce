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
  
  

  const PRIMARY_PROD = "https://shop.atlanticcompressor.com";

  
  
  let runtimeOrigin: string | null = null;
  try {
    const h = await (await import("next/headers")).headers();
    const host = h.get("host"); 
    if (host) {
      const isLocal = host.startsWith("localhost");
      const proto = isLocal ? "http" : "https";
      runtimeOrigin = `${proto}://${host}`;
    }
  } catch {
    
  }

  
  const vercelOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;

  
  const candidates = [runtimeOrigin, vercelOrigin, PRIMARY_PROD]
    .filter((x): x is string => !!x)
    .map((x) => x.replace(/\/+$/, "")); 

  
  const cleaned = candidates.filter((o) => {
    if (o.startsWith("http://localhost")) return true;
    return o.startsWith("https://");
  });

  const unique = Array.from(new Set(cleaned));

  
  return unique.slice(0, 2);
}




export async function createStorefrontToken(): Promise<string> {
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
        "X-Auth-Client": CLIENT_ID,
        "X-Auth-Token": ADMIN_TOKEN,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        channel_id: CHANNEL_ID,
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24,
        allowed_cors_origins, 
      }),
    }
  );

  const json = await res.json().catch(() => null);

  
  const token = json?.data?.token ?? json?.token ?? null;

  if (!res.ok || !token) {
    console.error("STOREFRONT TOKEN ERROR:", {
      status: res.status,
      statusText: res.statusText,
      channel_id: CHANNEL_ID,
      allowed_cors_origins,
      body: json,
    });

    
    throw new Error(`Failed to create storefront token (HTTP ${res.status})`);
  }

  return String(token);
}


export async function getOrCreateStorefrontToken(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get("storefront_token")?.value;

  if (existing) return existing;

  const token = await createStorefrontToken();

  cookieStore.set("storefront_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });

  return token;
}


export async function storefrontGraphQL<T = any>(
  query: string,
  variables?: Record<string, any>
): Promise<T> {
  const cookieStore = await cookies();

  async function executeWithToken(token: string) {
    const res = await fetch(GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });

    const text = await res.text().catch(() => "");
    let json: any = null;

    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    return { res, json, text };
  }

  
  let token = await getOrCreateStorefrontToken();

  
  let { res, json, text } = await executeWithToken(token);

  
  if (
    res.status === 401 &&
    text.includes("JWT is expired")
  ) {
    console.warn("Storefront token expired — refreshing...");

    const newToken = await createStorefrontToken();

    cookieStore.set("storefront_token", newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    token = newToken;

    
    const retry = await executeWithToken(token);
    res = retry.res;
    json = retry.json;
    text = retry.text;
  }

  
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

  if (!json) {
    throw {
      code: "STOREFRONT_BAD_JSON",
      message: "Storefront GraphQL returned non-JSON response",
      status: res.status,
      responseText: text?.slice(0, 1000),
    };
  }

  if (json?.errors?.length) {
    console.warn("STOREFRONT GRAPHQL RETURNED ERRORS:", JSON.stringify(json, null, 2));
  }

  return json as T;
}
