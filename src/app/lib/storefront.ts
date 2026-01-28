import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

const STORE_HASH = process.env.BIGCOMMERCE_STORE_HASH!;
const CHANNEL_ID = Number(process.env.BIGCOMMERCE_CHANNEL_ID);
const ADMIN_TOKEN = process.env.BIGCOMMERCE_ACCESS_TOKEN!; // Admin API token
const JWT_SECRET = process.env.JWT_SECRET!;

export const GRAPHQL_ENDPOINT = `https://store-${STORE_HASH}.mybigcommerce.com/graphql`;
export const STOREFRONT_API_ENDPOINT = `https://store-${STORE_HASH}.mybigcommerce.com`;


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
    return undefined; // invalid token => guest
  }
}

// --- Keep this name if your routes already use it ---
export async function createStorefrontToken(customerId?: number): Promise<string> {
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
        ...(customerId ? { customer_id: customerId } : {}),
      }),
    }
  );

  const json = await res.json().catch(() => null);

  if (!res.ok || !json?.data?.token) {
    console.error("STOREFRONT TOKEN ERROR:", json);
    throw new Error(`Failed to create storefront token`);
  }

  return json.data.token as string;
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

// --- Keep this name if your routes already use it ---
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
