import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront"; // adjust path to match your project

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const {
      productId,
      variantId,
      quantity,
    } = body as {
      productId?: number;
      variantId?: number;
      quantity?: number;
    };

    // BigCommerce createCart REQUIRES lineItems or giftCertificates
    if (!productId || !quantity) {
      return NextResponse.json(
        { error: "productId and quantity required to create a cart" },
        { status: 400 }
      );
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
            quantity,
          },
        ],
      },
    };

    const json = await storefrontGraphQL(mutation, variables);
    const cartId = json?.data?.cart?.createCart?.cart?.entityId;

    if (!cartId) {
      return NextResponse.json(
        { error: "Cart ID missing from response", details: json },
        { status: 500 }
      );
    }

    return NextResponse.json({ cartId }, { status: 200 });
  } catch (err) {
    console.error("CREATE CART ERROR:", err);
    return NextResponse.json({ error: "Failed to create cart" }, { status: 500 });
  }
}
