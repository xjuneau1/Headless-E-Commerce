import { NextResponse } from "next/server";
import { getSafeIdentifier, parseJsonBody, rejectIfDisallowedOrigin } from "../../../lib/apiSecurity";
import { enforceRateLimit } from "../../../lib/rateLimit";

type CartItem = { entityId?: string | number };

export async function POST(req: Request) {
  try {
    const originError = rejectIfDisallowedOrigin(req);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(req, {
      keyPrefix: "cart-clear",
      limit: 20,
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

    const origin = new URL(req.url).origin;
    const cartRes = await fetch(`${origin}/api/cart/get?cartId=${encodeURIComponent(cartId)}`, {
      cache: "no-store",
    });
    if (!cartRes.ok) throw new Error("Failed to fetch cart");

    const cartData = await cartRes.json();
    const cart = cartData?.cart ?? null;
    const allItems: CartItem[] = [
      ...(cart?.lineItems?.physicalItems ?? []),
      ...(cart?.lineItems?.digitalItems ?? []),
    ];

    const removePromises = allItems
      .map((item) => item?.entityId)
      .filter((itemId): itemId is string | number => itemId != null)
      .map((itemId) =>
        fetch(`${origin}/api/cart/update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cartId,
            lineItemId: String(itemId),
            quantity: 0,
          }),
        })
      );

    await Promise.all(removePromises);

    return NextResponse.json({ message: "Cart cleared" });
  } catch (err: unknown) {
    console.error("CART CLEAR ERROR:", err);

    return NextResponse.json(
      { error: "Failed to clear cart" },
      { status: 500 }
    );
  }
}
