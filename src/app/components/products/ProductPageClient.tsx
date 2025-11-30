"use client";

import ProductViewer from "../products/viewer/productviewer";
import PopularProductsBanner from "../banner/products/popularproductsbanner";

export default function ProductPageClient({ products, categories }: { products: any; categories: any }) {
  return (
    <>
      <PopularProductsBanner product={products} />
      <ProductViewer product={products} categories={categories} />
    </>
  );
}
