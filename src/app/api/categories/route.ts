import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../lib/storefront";

export async function GET() {
  try {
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
