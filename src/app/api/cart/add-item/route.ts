// app/api/cart/add-item/route.ts
import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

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
  return (
    s.includes("not purchasable") ||
    s.includes("variant") && s.includes("purchasable")
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body", code: "BAD_JSON" }, { status: 400 });
    }

    const { cartId, productId, variantId, quantity } = body as {
      cartId?: string; // UUID
      productId?: number;
      variantId?: number;
      quantity?: number;
    };

    if (!Number.isFinite(productId)) {
      return NextResponse.json({ error: "productId required", code: "MISSING_PRODUCT" }, { status: 400 });
    }

    const qty = Math.max(1, Number(quantity) || 1);

    // -------------------------
    // Create cart (no cartId)
    // -------------------------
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
          { error: "Cart ID missing from response", code: "CART_ID_MISSING", details: json },
          { status: 500 }
        );
      }

      return NextResponse.json({ cartId: String(newCartId) }, { status: 200 });
    }

    // -------------------------
    // Add to existing cart
    // -------------------------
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
      console.log("add-item error:", { code: "VARIANT_REQUIRED", message: errMsg });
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