import { NextResponse } from "next/server";
import { isStorefrontConfigured, storefrontGraphQL } from "../../../lib/storefront";

export async function GET(req: Request) {
  try {
    if (!isStorefrontConfigured()) {
      return NextResponse.json({ products: [], pageInfo: null, configured: false }, { status: 200 });
    }

    const url = new URL(req.url);
    const limit = Number(url.searchParams.get("limit") || "6");
    const after = url.searchParams.get("after") || null;

    const QUERY = `
      query FeaturedProducts($first: Int!, $after: String) {
        site {
          featuredProducts(first: $first, after: $after) {
            pageInfo { hasNextPage endCursor }
            edges {
              node {
                entityId
                name
                path
                description
                defaultImage { url(width: 640) altText }

                images(first: 10) {
                  edges {
                    node {
                      url(width: 640)
                      altText
                      isDefault
                    }
                  }
                }

                prices {
                  price { value currencyCode }
                  salePrice { value currencyCode }
                }

                availabilityV2 {
                  status
                  description
                }

                categories {
                  edges {
                    node { entityId name }
                  }
                }
              }
            }
          }
        }
      }
    `;

    const json = await storefrontGraphQL(QUERY, { first: limit, after });

    if (json?.errors?.length) {
      console.error("FEATURED GRAPHQL ERRORS:", JSON.stringify(json, null, 2));
      return NextResponse.json(
        { error: "Storefront GraphQL request failed", details: json.errors },
        { status: 500 }
      );
    }

    const conn = json?.data?.site?.featuredProducts;
    const products = (conn?.edges ?? []).map((e: any) => e.node);

    return NextResponse.json(
      { products, pageInfo: conn?.pageInfo ?? null },
      { status: 200 }
    );
  } catch (err) {
    console.error("FEATURED ROUTE ERROR:", err);
    return NextResponse.json(
      { error: "Failed to fetch featured products" },
      { status: 500 }
    );
  }
}
