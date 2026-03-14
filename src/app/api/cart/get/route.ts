import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const cartId = url.searchParams.get("cartId");
  if (!cartId) return NextResponse.json({ error: "cartId missing" }, { status: 400 });

  try {
    
    const query = `
      query Cart($cartId: String!) {
        site {
          cart(entityId: $cartId) {
            entityId
            currencyCode
            lineItems {
              physicalItems {
                entityId
                quantity
                name
                sku
                path
                productEntityId
                variantEntityId
                imageUrl
                extendedSalePrice { value currencyCode }
                extendedListPrice { value currencyCode }
              }
              digitalItems {
                entityId
                quantity
                name
                sku
                path
                productEntityId
                variantEntityId
                imageUrl
                extendedSalePrice { value currencyCode }
                extendedListPrice { value currencyCode }
              }
            }
          }
        }
      }
    `;

    const json = await storefrontGraphQL(query, { cartId });
    if (json?.errors?.length) {
      console.error("GET CART GRAPHQL ERROR:", JSON.stringify(json.errors, null, 2));
      return NextResponse.json(
        { error: "Storefront GraphQL request failed", details: json.errors },
        { status: 500 }
      );
    }

    const cart = json?.data?.site?.cart ?? null;
    
    return NextResponse.json({ cart }, { status: 200 });
  } catch (err) {
    console.error("GET CART ERROR:", err);
    return NextResponse.json({ error: "Failed to fetch cart" }, { status: 500 });
  }
}
