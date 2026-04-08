import { NextResponse } from "next/server";
import { isStorefrontConfigured, storefrontGraphQL } from "../../lib/storefront";

export async function GET() {
  try {
    if (!isStorefrontConfigured()) {
      return NextResponse.json({ categories: [], configured: false }, { status: 200 });
    }

    const QUERY = `
      query Categories {
        site {
          categoryTree {
            entityId
            name
            path
            children {
              entityId
              name
              path
              children {
                entityId
                name
                path
              }
            }
          }
        }
      }
    `;

    const json = await storefrontGraphQL(QUERY);
    return NextResponse.json({ categories: json?.data?.site?.categoryTree ?? [] }, { status: 200 });
  } catch (err) {
    console.error("CATEGORIES GRAPHQL ERROR:", err);
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}
