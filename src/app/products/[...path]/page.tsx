

import UniqueProductPageClient from "@/app/components/products/UniqueProductPageClient";
import { storefrontGraphQL } from "@/app/lib/storefront";

export default async function ProductPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const sp = await searchParams;
  const entityId = Number(sp?.id);

  if (!Number.isFinite(entityId)) {
    return <div className="p-8">Missing product id.</div>;
  }

  const QUERY = `
    query ProductAndRelated($entityId: Int!) {
      site {
        product(entityId: $entityId) {
          entityId
          name
          path
          description
          sku
          brand {
            name
          }

          options {
            edges {
              node {
                entityId
                displayName
                isRequired
                values {
                  edges {
                    node {
                      label
                      entityId
                    }
                  }
                }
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

          categories {
            edges {
              node {
                entityId
                name
              }
            }
          }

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
                inventory {
                  isInStock
                  aggregated {
                    availableToSell
                  }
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

  const productCategoryNodes = (product.categories?.edges ?? [])
    .map((e: any) => e?.node)
    .filter(Boolean);

  const nonShopAllCategoryIds = productCategoryNodes
    .filter((node: any) => String(node?.name ?? "").trim().toLowerCase() !== "shop all")
    .map((node: any) => Number(node?.entityId))
    .filter((id: number) => Number.isFinite(id));

  // Fallback to first category only if no non-Shop-All category exists.
  const primaryCategoryId =
    nonShopAllCategoryIds[0] ?? Number(product.categories?.edges?.[0]?.node?.entityId);

  let relatedProducts: any[] = [];

  if (Number.isFinite(primaryCategoryId)) {
    const RELATED_QUERY = `
      query RelatedProducts($categoryId: Int!) {
        site {
          category(entityId: $categoryId) {
            products(first: 12) {
              edges {
                node {
                  entityId
                  name
                  path
                  description
                  brand {
                    name
                  }
                  defaultImage {
                    url(width: 400)
                    altText
                  }
                  images(first: 2) {
                    edges {
                      node {
                        url(width: 400)
                        altText
                      }
                    }
                  }
                  prices {
                    price { value currencyCode }
                    salePrice { value currencyCode }
                  }
                  options {
                    edges {
                      node {
                        entityId
                        displayName
                        isRequired
                        values {
                          edges {
                            node {
                              label
                              entityId
                            }
                          }
                        }
                      }
                    }
                  }
                  productOptions {
                    edges {
                      node {
                        entityId
                        displayName
                        isRequired
                        ... on MultipleChoiceOption {
                          values {
                            edges {
                              node {
                                label
                                entityId
                              }
                            }
                          }
                        }
                      }
                    }
                  }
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
                      }
                    }
                  }
                  categories {
                    edges {
                      node {
                        entityId
                        name
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    const relatedJson: any = await storefrontGraphQL(RELATED_QUERY, {
      categoryId: primaryCategoryId,
    });

    relatedProducts =
      relatedJson?.data?.site?.category?.products?.edges
        ?.map((e: any) => e.node)
        ?.filter((p: any) => p.entityId !== entityId) ?? [];
  }

  return (
    <UniqueProductPageClient
      product={product}
      relatedProducts={relatedProducts}
    />
  );
}
