import React from "react";
import ProductViewer from "../components/products/viewer/productviewer";
import ProductsBanner from "../components/banner/productsbanner";
async function getProducts() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/products`, {
    cache: "no-store"
  });
  if (!res.ok) throw new Error("Failed to fetch products");
  return res.json();
}

export default async function ProductsPage() {
  const products = await getProducts();
  return (
    <>
      <ProductsBanner product={products}/>
      <ProductViewer product={products} />
    </>
  );
}
