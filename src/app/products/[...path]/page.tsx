// app/products/[...path]/page.tsx
import UniqueProductPageClient from "@/app/components/products/UniqueProductPageClient";
import { storefrontGraphQL } from "@/app/lib/storefront";

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: { path?: string[] };
  searchParams: Promise<{ id?: string }>;
}) {
  const sp = await searchParams;           // 👈 THIS is the fix
  const entityId = Number(sp?.id);

  if (!Number.isFinite(entityId)) {
    return <div className="p-8">Missing product id.</div>;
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

        availabilityV2 { status description }

        categories { edges { node { entityId name } } }

        # ✅ variants need their option selections exposed
        variants(first: 100) {
          edges {
            node {
              entityId
              sku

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

  const json: any = await storefrontGraphQL(QUERY, { entityId });
  const product = json?.data?.site?.product;

  if (!product) {
    return <div className="p-8">Product not found.</div>;
  }

  return <UniqueProductPageClient product={product} />;
}
