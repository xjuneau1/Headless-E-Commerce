import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const { cartId, lineItemId } = body as {
      cartId?: string;
      lineItemId?: string;
    };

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
    console.error(err);
    return NextResponse.json({ error: "Failed to remove item" }, { status: 500 });
  }
}
