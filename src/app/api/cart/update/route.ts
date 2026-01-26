import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const {
      cartId,
      lineItemId,
      quantity,
      productEntityId,
      variantEntityId,
      sku,
    } = body as {
      cartId?: string;       // UUID
      lineItemId?: string;   // UUID
      quantity?: number;
      productEntityId?: number;
      variantEntityId?: number;
      sku?: string;          // fallback only (simple items)
    };

    if (!cartId || !lineItemId || typeof quantity !== "number") {
      return NextResponse.json(
        { error: "cartId, lineItemId, quantity required" },
        { status: 400 }
      );
    }

    // ✅ delete when qty < 1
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

    // ✅ BigCommerce requires product identity on update.
    // Prefer product+variant (variant products), otherwise product, otherwise sku.
    const hasProductVariant = Number.isFinite(productEntityId) && Number.isFinite(variantEntityId);
    const hasProductOnly = Number.isFinite(productEntityId);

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
