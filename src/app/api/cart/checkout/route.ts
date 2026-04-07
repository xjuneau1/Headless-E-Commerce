import { NextResponse } from "next/server";
import { getSafeIdentifier, parseJsonBody, rejectIfDisallowedOrigin } from "../../../lib/apiSecurity";
import { enforceRateLimit } from "../../../lib/rateLimit";

export async function POST(req: Request) {
  try {
    const originError = rejectIfDisallowedOrigin(req);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(req, {
      keyPrefix: "cart-checkout",
      limit: 30,
      windowMs: 10 * 60 * 1000,
    });
    if (rateLimitError) return rateLimitError;

    const body = await parseJsonBody<Record<string, unknown>>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const cartId = getSafeIdentifier(body.cartId);
    if (!cartId) {
      return NextResponse.json({ error: "Missing or invalid cartId" }, { status: 400 });
    }

    const res = await fetch(
      `${process.env.BIGCOMMERCE_API_BASE_URL}/v3/carts/${cartId}/redirect_urls`,
      {
        method: "POST",
        headers: {
          "X-Auth-Token": process.env.BIGCOMMERCE_ACCESS_TOKEN!,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      }
    );

    if (!res.ok) {
      const text = await res.text();
      console.error("CHECKOUT REDIRECT ERROR:", {
        status: res.status,
        body: text.slice(0, 500),
      });
      return NextResponse.json({ error: "Failed to start checkout" }, { status: 500 });
    }

    const data = await res.json();
    return NextResponse.json({ redirectUrls: data.data ?? data });
  } catch (err) {
    console.error("CHECKOUT ROUTE ERROR:", err);
    return NextResponse.json({ error: "Failed to start checkout" }, { status: 500 });
  }
}
