import { NextResponse } from "next/server";
import { isStorefrontConfigured, storefrontGraphQL } from "../../lib/storefront";

export async function GET(req: Request) {
  let RESTdata = null;
  try {
    if (!isStorefrontConfigured()) {
      return NextResponse.json(
        { products: [], pageInfo: null, mode: "browse", configured: false },
        { status: 200 }
      );
    }
    const { searchParams } = new URL(req.url);

    const keyword = (searchParams.get("keyword") || "").trim();
    const category = (searchParams.get("category") || "").trim(); 
    const minPrice = (searchParams.get("min_price") || "").trim();
    const maxPrice = (searchParams.get("max_price") || "").trim();

    const limit = Number(searchParams.get("limit") || "12");
    const after = searchParams.get("after") || null;

    const hasAnyFilter = !!keyword || !!category || !!minPrice || !!maxPrice;

    
    if (hasAnyFilter) {
      const QUERY_SEARCH = `
        query ProductsSearch($filters: SearchProductsFiltersInput!, $first: Int, $after: String) {
          site {
            search {
              searchProducts(filters: $filters) {
                products(first: $first, after: $after) {
                  pageInfo { hasNextPage endCursor }
                  edges {
                    node {
                      entityId
                      name
                      brand {
                        entityId
                        name
                        path
                      }
                      path
                      description
                      sku
                      plainTextDescription
                      addToCartUrl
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
                      prices { price { value currencyCode } salePrice { value currencyCode } }
                      variants(first: 100) {
                        edges {
                          node {
                            entityId
                            prices {
                              price { value currencyCode }
                              salePrice { value currencyCode }
                            }
                          }
                        }
                      }
                      availabilityV2 { status description }
                      categories { edges { node { entityId name } } }
                    }
                  }
                }
              }
            }
          }
        }
      `;

      const filters: any = {};
      if (keyword) filters.searchTerm = keyword;
      if (category) filters.categoryEntityId = Number(category);

      
      if (minPrice || maxPrice) {
        filters.price = {
          ...(minPrice ? { minPrice: Number(minPrice) } : {}),
          ...(maxPrice ? { maxPrice: Number(maxPrice) } : {}),
        };
      }

      const json = await storefrontGraphQL(QUERY_SEARCH, {
        filters,
        first: limit,
        after,
      });

      if (json?.errors?.length) {
        console.error("STOREFRONT GRAPHQL ERROR:", JSON.stringify(json, null, 2));
        return NextResponse.json(
          { error: "Storefront GraphQL request failed", details: json.errors },
          { status: 500 }
        );
      }

      const productsConn = json?.data?.site?.search?.searchProducts?.products;
      const products = (productsConn?.edges ?? []).map((e: any) => e.node);
      
      return NextResponse.json(
        { products, pageInfo: productsConn?.pageInfo ?? null, mode: "search" },
        { status: 200 }
      );
    }

    
    const QUERY_BROWSE = `
      query ProductsBrowse($first: Int, $after: String) {
        site {
          products(first: $first, after: $after) {
            pageInfo { hasNextPage endCursor }
            edges {
              node {
                entityId
                name
                path
                description
                reviewSummary {
                  numberOfReviews
                  summationOfRatings
                }

                brand {
                  entityId
                  name
                  defaultImage { url(width: 640) }
                  path
                  
                }
                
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

                variants {
                  edges {
                    node {
                      id
                      entityId
                      sku
                      isPurchasable
                      defaultImage { url(width: 640) }
                      prices { price { value currencyCode } salePrice { value currencyCode } }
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

                defaultImage { url(width: 640) }
                images(first: 10) {
                  edges {
                    node {
                      url(width: 640)
                      altText
                      isDefault
                    }
                  }
                }
                prices { price { value currencyCode } }

                
                availabilityV2 {
                  status
                  description
                }

                
                categories {
                  edges { node { entityId name } }
                }
              }
            }
          }
        }
      }
    `;
    const json = await storefrontGraphQL(QUERY_BROWSE, {
      first: limit,
      after,
    });

    if (json?.errors?.length) {
      console.error("STOREFRONT GRAPHQL ERROR:", JSON.stringify(json, null, 2));
      return NextResponse.json(
        { error: "Storefront GraphQL request failed", details: json.errors },
        { status: 500 }
      );
    }

    const productsConn = json?.data?.site?.products;
    const products = (productsConn?.edges ?? []).map((e: any) => e.node);

    return NextResponse.json(
      { products, pageInfo: productsConn?.pageInfo ?? null, mode: "browse" },
      { status: 200 }
    );
  } catch (err) {
    console.error("PRODUCTS GRAPHQL ERROR:", err);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}
