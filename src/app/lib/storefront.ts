import { cookies } from "next/headers";

type StorefrontEnv = {
  storeHash: string;
  adminToken: string;
  clientId: string;
  channelIdRaw: string;
  channelId: number;
};

function getStorefrontEnv(): StorefrontEnv {
  const storeHash = process.env.BIGCOMMERCE_STORE_HASH?.trim() ?? "";
  const adminToken = process.env.BIGCOMMERCE_ACCESS_TOKEN?.trim() ?? "";
  const clientId = process.env.BIGCOMMERCE_CLIENT_ID?.trim() ?? "";
  const channelIdRaw = process.env.BIGCOMMERCE_CHANNEL_ID?.trim() ?? "";
  const channelId = Number(channelIdRaw);

  if (!clientId) throw new Error("Missing BIGCOMMERCE_CLIENT_ID");
  if (!adminToken) throw new Error("Missing BIGCOMMERCE_ACCESS_TOKEN");
  if (!storeHash) throw new Error("Missing BIGCOMMERCE_STORE_HASH");
  if (!channelIdRaw || !Number.isFinite(channelId) || channelId <= 0) {
    throw new Error(`Invalid BIGCOMMERCE_CHANNEL_ID: "${channelIdRaw}". Must be a valid numeric channel id.`);
  }

  return { storeHash, adminToken, clientId, channelIdRaw, channelId };
}

export function isStorefrontConfigured(): boolean {
  try {
    getStorefrontEnv();
    return true;
  } catch {
    return false;
  }
}

export function getGraphqlEndpoint(): string {
  const { storeHash } = getStorefrontEnv();
  return `https://store-${storeHash}.mybigcommerce.com/graphql`;
}

async function getAllowedCorsOrigins(): Promise<string[]> {
  const configuredOrigin =
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.SITE_URL ??
    process.env.APP_URL ??
    null;

  let runtimeOrigin: string | null = null;
  try {
    const h = await (await import("next/headers")).headers();
    const host = h.get("host");
    if (host) {
      const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
      const proto = isLocal ? "http" : "https";
      runtimeOrigin = `${proto}://${host}`;
    }
  } catch {
    // Ignore runtime host detection failures and fall back to configured origins.
  }

  const vercelOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null;

  const candidates = [runtimeOrigin, vercelOrigin, configuredOrigin]
    .filter((x): x is string => !!x)
    .map((x) => x.replace(/\/+$/, ""));

  const cleaned = candidates.filter((origin) => {
    if (origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) {
      return true;
    }

    return origin.startsWith("https://");
  });

  return Array.from(new Set(cleaned)).slice(0, 3);
}

export async function createStorefrontToken(): Promise<string> {
  const { storeHash, adminToken, clientId, channelId } = getStorefrontEnv();
  const allowed_cors_origins = await getAllowedCorsOrigins();

  const res = await fetch(
    `https://api.bigcommerce.com/stores/${storeHash}/v3/storefront/api-token`,
    {
      method: "POST",
      headers: {
        "X-Auth-Client": clientId,
        "X-Auth-Token": adminToken,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        channel_id: channelId,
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
      channel_id: channelId,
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
  const graphqlEndpoint = getGraphqlEndpoint();

  async function executeWithToken(token: string) {
    const res = await fetch(graphqlEndpoint, {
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

  if (res.status === 401 && text.includes("JWT is expired")) {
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
