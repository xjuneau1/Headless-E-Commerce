"use client";
import { useState, useEffect } from "react";
import ProductViewer from "../products/viewer/productviewer";
import Featured from "../products/viewer/featured";
import FeaturedBanner from "./viewer/featuredbanner";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import ProductsBanner from "../banner/productsbanner";
import { siteConfig } from "@/app/lib/siteConfig";

export default function ProductPageClient({
  products,
  categories,
  featured,
  initialSearchQuery = "",
  initialCategoryIds = [],
  initialBrandNames = [],
}: {
  products: StorefrontProduct[];
  categories: CategoryNode[];
  featured: StorefrontProduct[];
  initialSearchQuery?: string;
  initialCategoryIds?: number[];
  initialBrandNames?: string[];
}) {
  const [allProducts, setProducts] = useState<StorefrontProduct[]>(products);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);

  useEffect(() => {
    setProducts(products);
  }, [products]);

  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  return (
    <>
      <ProductsBanner
        eyebrow={siteConfig.catalog.productsBannerEyebrow}
        title={siteConfig.catalog.productsBannerTitle}
        description={siteConfig.catalog.productsBannerDescription}
      />
      <ProductViewer
        products={allProducts}
        categories={categories}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        initialCategoryIds={initialCategoryIds}
        initialBrandNames={initialBrandNames}
      />
      <FeaturedBanner
        count={featured.length}
        eyebrow={siteConfig.catalog.featuredEyebrow}
        title={siteConfig.catalog.featuredTitle}
        highlight={siteConfig.catalog.featuredHighlight}
        description={siteConfig.catalog.featuredDescription}
      />
      <Featured featured={featured} />
    </>
  );
}
