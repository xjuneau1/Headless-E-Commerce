import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";
import {
  getNonNegativeInt,
  getOptionalSafeString,
  getPositiveInt,
  getSafeIdentifier,
  parseJsonBody,
  rejectIfDisallowedOrigin,
} from "../../../lib/apiSecurity";
import { enforceRateLimit } from "../../../lib/rateLimit";

export async function POST(req: Request) {
  try {
    const originError = rejectIfDisallowedOrigin(req);
    if (originError) return originError;

    const rateLimitError = enforceRateLimit(req, {
      keyPrefix: "cart-update",
      limit: 180,
      windowMs: 5 * 60 * 1000,
    });
    if (rateLimitError) return rateLimitError;

    const body = await parseJsonBody<Record<string, unknown>>(req);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const cartId = getSafeIdentifier(body.cartId);
    const lineItemId = getSafeIdentifier(body.lineItemId);
    const quantity = getNonNegativeInt(body.quantity, 100);
    const productEntityId = body.productEntityId == null ? null : getPositiveInt(body.productEntityId, { min: 1, max: 1_000_000_000 });
    const variantEntityId = body.variantEntityId == null ? null : getPositiveInt(body.variantEntityId, { min: 1, max: 1_000_000_000 });
    const sku = getOptionalSafeString(body.sku, 120);

    if (!cartId || !lineItemId || quantity == null) {
      return NextResponse.json(
        { error: "cartId, lineItemId, and a valid quantity are required" },
        { status: 400 }
      );
    }

    if (body.productEntityId != null && productEntityId == null) {
      return NextResponse.json({ error: "Invalid productEntityId" }, { status: 400 });
    }

    if (body.variantEntityId != null && variantEntityId == null) {
      return NextResponse.json({ error: "Invalid variantEntityId" }, { status: 400 });
    }

    if (quantity < 1) {
      const delMutation = `
        mutation DeleteCartLineItem($input: DeleteCartLineItemInput!) {
          cart {
            deleteCartLineItem(input: $input) {
              cart { entityId }
            }
          }
        }
      `;
      const delVars = { input: { cartEntityId: cartId, lineItemEntityId: lineItemId } };
      const delJson = await storefrontGraphQL(delMutation, delVars);
      return NextResponse.json({
        ok: true,
        removed: true,
        cartId: delJson?.data?.cart?.deleteCartLineItem?.cart?.entityId ?? cartId,
      });
    }

    const hasProductVariant = productEntityId != null && variantEntityId != null;
    const hasProductOnly = productEntityId != null;

    if (!hasProductVariant && !hasProductOnly && !sku) {
      return NextResponse.json(
        { error: "Missing product identity for update: provide productEntityId (+ variantEntityId if applicable) or sku." },
        { status: 400 }
      );
    }

    const mutation = `
      mutation UpdateCartLineItem($input: UpdateCartLineItemInput!) {
        cart {
          updateCartLineItem(input: $input) {
            cart { entityId }
          }
        }
      }
    `;

    const variables = {
      input: {
        cartEntityId: cartId,
        lineItemEntityId: lineItemId,
        data: {
          lineItem: {
            quantity,
            ...(hasProductVariant
              ? { productEntityId, variantEntityId }
              : hasProductOnly
                ? { productEntityId }
                : { sku }),
          },
        },
      },
    };

    const json = await storefrontGraphQL(mutation, variables);

    return NextResponse.json({
      ok: true,
      removed: false,
      cartId: json?.data?.cart?.updateCartLineItem?.cart?.entityId ?? cartId,
    });
  } catch (err) {
    console.error("CART UPDATE ERROR:", err);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
}
