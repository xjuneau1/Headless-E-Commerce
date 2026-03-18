import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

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
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body", code: "BAD_JSON" }, { status: 400 });
    }

    const { productId, variantId, quantity } = body as {
      productId?: number;
      variantId?: number;
      quantity?: number;
    };

    if (!Number.isFinite(productId)) {
      return NextResponse.json(
        { error: "productId required to create a cart", code: "MISSING_PRODUCT" },
        { status: 400 }
      );
    }

    const qty = Math.max(1, Number(quantity) || 1);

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
        { error: "Cart ID missing from response", code: "CART_ID_MISSING", details: json },
        { status: 500 }
      );
    }

    return NextResponse.json({ cartId: String(cartId) }, { status: 200 });
  } catch (err) {
    console.error("CREATE CART ERROR:", err);
    return NextResponse.json({ error: "Failed to create cart", code: "SERVER_ERROR" }, { status: 500 });
  }
}
