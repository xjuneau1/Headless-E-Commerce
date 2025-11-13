import React from "react";
import ProductViewer from "../components/products/viewer/productviewer";
import PopularProductsBanner from "../components/banner/products/popularproductsbanner";
async function getProducts() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/products`, {
    cache: "no-store"
  });
  if (!res.ok) throw new Error("Failed to fetch products");
  return res.json();
}
async function getCategories(){
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/categories`, {
    cache: "no-store"
  });
  if (!res.ok) throw new Error("Failed to fetch categorires");
  return res.json();
}
async function getOrders(){
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/orders`, {
    cache: "no-store"
  });
  if (!res.ok) throw new Error("Failed to fetch orders");
  return res.json();
}

export default async function ProductsPage() {
  const products = await getProducts();
  const categories = await getCategories();
  const orders = await getOrders();
  // console.log("Orders:", orders);
  // console.log("Products:", products);
  return (
    <>
      <PopularProductsBanner product={products}/>
      <ProductViewer product={products} categories={categories}/>
    </>
  );
}
