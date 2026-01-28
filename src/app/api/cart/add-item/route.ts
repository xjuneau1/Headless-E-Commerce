import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const { cartId, productId, variantId, quantity } = body as {
      cartId?: string; // UUID in your store
      productId?: number;
      variantId?: number;
      quantity?: number;
    };

    if (!productId || !quantity) {
      return NextResponse.json({ error: "productId and quantity required" }, { status: 400 });
    }

    const qty = Math.max(1, Number(quantity) || 1);

    // ✅ Create cart with first item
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
      console.log("CreateCart raw json:", JSON.stringify(json, null, 2));

      const newCartId = json?.data?.cart?.createCart?.cart?.entityId;

      if (!newCartId) {
        return NextResponse.json(
          { error: "Cart ID missing from response", details: json },
          { status: 500 }
        );
      }

      // ✅ In your store, this is a UUID string
      return NextResponse.json({ cartId: String(newCartId) }, { status: 200 });
    }

    // ✅ Add items to existing cart
    // keep `data` because your schema complained about `lineItems` on AddCartLineItemsInput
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
    console.log("AddCartLineItems raw json:", JSON.stringify(json, null, 2));

    const updatedCartId = json?.data?.cart?.addCartLineItems?.cart?.entityId;

    return NextResponse.json({ cartId: String(updatedCartId ?? cartId) }, { status: 200 });
  } catch (err) {
    console.error("ADD ITEM ERROR:", err);
    return NextResponse.json({ error: "Failed to add item" }, { status: 500 });
  }
}
