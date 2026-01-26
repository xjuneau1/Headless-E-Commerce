import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

export async function POST(req: Request) {
  try {
    const { cartEntityId } = await req.json();
    if (!cartEntityId) {
      return NextResponse.json({ error: "cartEntityId required" }, { status: 400 });
    }

    const mutation = `
      mutation CreateCartRedirectUrls($cartEntityId: String!) {
        cart {
          createCartRedirectUrls(input: { cartEntityId: $cartEntityId }) {
            redirectUrls { redirectedCheckoutUrl }
            errors {
              __typename
              ... on Error { message }
              ... on NotFoundError { message }
            }
          }
        }
      }
    `;

    const json = await storefrontGraphQL(mutation, { cartEntityId });
    const payload = json?.data?.cart?.createCartRedirectUrls;

    if (!payload?.redirectUrls?.redirectedCheckoutUrl) {
      return NextResponse.json(
        { error: "Checkout creation failed", details: payload?.errors ?? json },
        { status: 500 }
      );
    }

    return NextResponse.json({ checkoutUrl: payload.redirectUrls.redirectedCheckoutUrl }, { status: 200 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
