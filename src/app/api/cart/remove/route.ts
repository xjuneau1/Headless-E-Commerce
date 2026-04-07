import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";
import { getSafeIdentifier, parseJsonBody, rejectIfDisallowedOrigin } from "../../../lib/apiSecurity";
import { enforceRateLimit } from "../../../lib/rateLimit";

export async function POST(req: Request) {
  try {
    const originError = rejectIfDisallowedOrigin(req);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(req, {
      keyPrefix: "cart-remove",
      limit: 180,
      windowMs: 5 * 60 * 1000,
    });
    if (rateLimitError) return rateLimitError;

    const body = await parseJsonBody<Record<string, unknown>>(req);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const cartId = getSafeIdentifier(body.cartId);
    const lineItemId = getSafeIdentifier(body.lineItemId);

    if (!cartId || !lineItemId) {
      return NextResponse.json({ error: "cartId and lineItemId required" }, { status: 400 });
    }

    const mutation = `
      mutation RemoveCartLineItem($input: RemoveCartLineItemInput!) {
        cart {
          removeCartLineItem(input: $input) {
            cart { entityId }
          }
        }
      }
    `;

    const variables = {
      input: {
        cartEntityId: cartId,
        lineItemEntityId: lineItemId,
      },
    };

    const json = await storefrontGraphQL(mutation, variables);
    return NextResponse.json({ ok: true, cartId: json?.data?.cart?.removeCartLineItem?.cart?.entityId ?? cartId }, { status: 200 });
  } catch (err) {
    console.error("REMOVE ITEM ERROR:", err);
    return NextResponse.json({ error: "Failed to remove item" }, { status: 500 });
  }
}
