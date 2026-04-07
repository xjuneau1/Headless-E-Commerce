import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";
import {
  getPositiveInt,
  getSafeIdentifier,
  parseJsonBody,
  rejectIfDisallowedOrigin,
} from "../../../lib/apiSecurity";
import { enforceRateLimit } from "../../../lib/rateLimit";

function extractGraphQLErrorMessage(json: any): string | null {
  const top = json?.errors?.[0]?.message;
  if (typeof top === "string" && top.trim()) return top;

  const payload =
    json?.data?.cart?.addCartLineItems?.errors?.[0]?.message ??
    json?.data?.cart?.createCart?.errors?.[0]?.message;

  if (typeof payload === "string" && payload.trim()) return payload;

  return null;
}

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

function isVariantNotPurchasableMessage(msg: string) {
  const s = msg.toLowerCase();
  return s.includes("not purchasable") || (s.includes("variant") && s.includes("purchasable"));
}

export async function POST(req: Request) {
  try {
    const originError = rejectIfDisallowedOrigin(req);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(req, {
      keyPrefix: "cart-add-item",
      limit: 120,
      windowMs: 5 * 60 * 1000,
    });
    if (rateLimitError) return rateLimitError;

    const body = await parseJsonBody<Record<string, unknown>>(req);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body", code: "BAD_JSON" }, { status: 400 });
    }

    const cartId = body.cartId == null ? null : getSafeIdentifier(body.cartId);
    const productId = getPositiveInt(body.productId, { min: 1, max: 1_000_000_000 });
    const variantId = body.variantId == null ? undefined : getPositiveInt(body.variantId, { min: 1, max: 1_000_000_000 }) ?? undefined;
    const qty = body.quantity == null ? 1 : getPositiveInt(body.quantity, { min: 1, max: 100 });

    if (body.cartId != null && !cartId) {
      return NextResponse.json({ error: "Invalid cartId", code: "BAD_CART_ID" }, { status: 400 });
    }

    if (!productId) {
      return NextResponse.json({ error: "productId required", code: "MISSING_PRODUCT" }, { status: 400 });
    }

    if (body.variantId != null && variantId == null) {
      return NextResponse.json({ error: "Invalid variantId", code: "BAD_VARIANT_ID" }, { status: 400 });
    }

    if (qty == null) {
      return NextResponse.json({ error: "quantity must be between 1 and 100", code: "BAD_QUANTITY" }, { status: 400 });
    }

    if (!cartId) {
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

      const errMsg = extractGraphQLErrorMessage(json);
      if (errMsg) {
        if (!variantId && isVariantRequiredMessage(errMsg)) {
          return NextResponse.json(
            { error: "Variant required", code: "VARIANT_REQUIRED", message: errMsg },
            { status: 422 }
          );
        }

        return NextResponse.json(
          { error: "Failed to create cart", code: "CREATE_CART_FAILED", message: errMsg },
          { status: 400 }
        );
      }

      const newCartId = json?.data?.cart?.createCart?.cart?.entityId;
      if (!newCartId) {
        return NextResponse.json(
          { error: "Cart ID missing from response", code: "CART_ID_MISSING" },
          { status: 500 }
        );
      }

      return NextResponse.json({ cartId: String(newCartId) }, { status: 200 });
    }

    const mutation = `
      mutation AddCartLineItems($input: AddCartLineItemsInput!) {
        cart {
          addCartLineItems(input: $input) {
            cart { entityId }
          }
        }
      }
    `;

    const variables = {
      input: {
        cartEntityId: cartId,
        data: {
          lineItems: [
            {
              productEntityId: productId,
              ...(variantId ? { variantEntityId: variantId } : {}),
              quantity: qty,
            },
          ],
        },
      },
    };

    const json = await storefrontGraphQL(mutation, variables);

    const errMsg = extractGraphQLErrorMessage(json);
    if (errMsg) {
      if (isVariantNotPurchasableMessage(errMsg)) {
        return NextResponse.json(
          {
            error: "Variant not purchasable",
            code: "VARIANT_NOT_PURCHASABLE",
            message: errMsg,
          },
          { status: 422 }
        );
      }

      if (!variantId && isVariantRequiredMessage(errMsg)) {
        return NextResponse.json(
          { error: "Variant required", code: "VARIANT_REQUIRED", message: errMsg },
          { status: 422 }
        );
      }

      const s = errMsg.toLowerCase();
      const cartProblem =
        s.includes("cart not found") ||
        s.includes("invalid") ||
        s.includes("cartentityid") ||
        s.includes("not found");

      return NextResponse.json(
        {
          error: "Failed to add item",
          code: cartProblem ? "CART_INVALID" : "ADD_FAILED",
          message: errMsg,
        },
        { status: cartProblem ? 404 : 400 }
      );
    }

    const updatedCartId = json?.data?.cart?.addCartLineItems?.cart?.entityId;
    return NextResponse.json({ cartId: String(updatedCartId ?? cartId) }, { status: 200 });
  } catch (err: any) {
    console.error("ADD ITEM ERROR:", err);

    return NextResponse.json(
      {
        error: "Failed to add item",
        code: "SERVER_ERROR",
        message: err?.message || String(err),
      },
      { status: 500 }
    );
  }
}
