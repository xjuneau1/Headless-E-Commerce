import { NextResponse } from "next/server";
import { storefrontGraphQL } from "../../../lib/storefront";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;
  const productId = Number(id);

  if (!Number.isFinite(productId)) {
    return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
  }

  const QUERY = `
  query ProductDetail($entityId: Int!) {
    site {
      product(entityId: $entityId) {
        entityId
        name
        path
        description
        sku

        # ✅ Use ONE option source with values
        options{
                  edges {
                    node {
                      entityId
                      displayName
                      isRequired
                      values {
                        edges {
                          node{
                            label
                            entityId
                          }
                        }
                      }
                    }
                  }
                }

                productOptions{
                  edges {
                      node {
                        entityId
                        displayName
                        isRequired
                      }
                  }
                }

        defaultImage { url(width: 800) altText }

        prices {
          price { value currencyCode }
          salePrice { value currencyCode }
        }

        availabilityV2 { status description }

        categories { edges { node { entityId name } } }

        # ✅ variants need their option selections exposed
        variants(first: 100) {
          edges {
            node {
              entityId
              sku
              isPurchasable
              prices {
                price { value currencyCode }
                salePrice { value currencyCode }
              }

              options {
                edges {
                  node {
                    entityId
                    displayName
                    values {
                      edges {
                        node {
                          entityId
                          label
                        }
                      }
                    }
                  }
                }
              }

              inventory {
                isInStock
                aggregated {
                  availableToSell
                  warningLevel
                }
              }
            }
          }
        }
      }
    }
  }
`;

  
  const json = await storefrontGraphQL(QUERY, { entityId: productId });

  const product = json?.data?.site?.product;

  if (!product) {
    return NextResponse.json({ error: "Product not found", details: json }, { status: 404 });
  }

  const variantNodes = (product.variants?.edges ?? []).map((e: any) => e?.node).filter(Boolean);

  const anyVariantInStock = variantNodes.some((v: any) => v?.isInStock === true);

  const computedInStock =
    product.isInStock === true ||
    (product.hasVariantInventory === true ? anyVariantInStock : false);

  return NextResponse.json({
    product: {
      ...product,
      variants: variantNodes,
      computedInStock,
      anyVariantInStock,
    },
  });
}
