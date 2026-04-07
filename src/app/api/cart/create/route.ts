import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";
import {
  getPositiveInt,
  parseJsonBody,
  rejectIfDisallowedOrigin,
} from "../../../lib/apiSecurity";
import { enforceRateLimit } from "../../../lib/rateLimit";

function isVariantRequiredMessage(msg: string) {
  const s = msg.toLowerCase();
  return (
    s.includes("variant id is required") ||
    (s.includes("has options") && s.includes("required")) ||
    (s.includes("option") && (s.includes("required") || s.includes("please select"))) ||
    s.includes("must choose") ||
    s.includes("must select")
  );
}

export async function POST(req: Request) {
  try {
    const originError = rejectIfDisallowedOrigin(req);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(req, {
      keyPrefix: "cart-create",
      limit: 60,
      windowMs: 5 * 60 * 1000,
    });
    if (rateLimitError) return rateLimitError;

    const body = await parseJsonBody<Record<string, unknown>>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body", code: "BAD_JSON" }, { status: 400 });
    }

    const productId = getPositiveInt(body.productId, { min: 1, max: 1_000_000_000 });
    const variantId = body.variantId == null ? undefined : getPositiveInt(body.variantId, { min: 1, max: 1_000_000_000 }) ?? undefined;
    const qty = body.quantity == null ? 1 : getPositiveInt(body.quantity, { min: 1, max: 100 });

    if (!productId) {
      return NextResponse.json(
        { error: "productId required to create a cart", code: "MISSING_PRODUCT" },
        { status: 400 }
      );
    }

    if (body.variantId != null && variantId == null) {
      return NextResponse.json({ error: "Invalid variantId", code: "BAD_VARIANT_ID" }, { status: 400 });
    }

    if (qty == null) {
      return NextResponse.json({ error: "quantity must be between 1 and 100", code: "BAD_QUANTITY" }, { status: 400 });
    }

    const mutation = `
      mutation CreateCart($input: CreateCartInput!) {
        cart {
          createCart(input: $input) {
            cart { entityId }
          }
        }
      }
    `;

    const variables = {
      input: {
        lineItems: [
          {
            productEntityId: productId,
            ...(variantId ? { variantEntityId: variantId } : {}),
            quantity: qty,
          },
        ],
      },
    };

    const json = await storefrontGraphQL(mutation, variables);

    const msg = json?.errors?.[0]?.message;
    if (typeof msg === "string" && msg.trim()) {
      if (!variantId && isVariantRequiredMessage(msg)) {
        return NextResponse.json(
          { error: "Variant required", code: "VARIANT_REQUIRED", message: msg },
          { status: 422 }
        );
      }

      return NextResponse.json(
        { error: "Failed to create cart", code: "CREATE_CART_FAILED", message: msg },
        { status: 400 }
      );
    }

    const cartId = json?.data?.cart?.createCart?.cart?.entityId;

    if (!cartId) {
      return NextResponse.json(
        { error: "Cart ID missing from response", code: "CART_ID_MISSING" },
        { status: 500 }
      );
    }

    return NextResponse.json({ cartId: String(cartId) }, { status: 200 });
  } catch (err) {
    console.error("CREATE CART ERROR:", err);
    return NextResponse.json({ error: "Failed to create cart", code: "SERVER_ERROR" }, { status: 500 });
  }
}
