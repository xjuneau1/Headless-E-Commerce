import ProductPageClient from "../components/products/ProductPageClient";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

async function getProducts() {
  const res = await fetch(`${baseUrl}/api/products`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch products");
  return res.json();
}

async function getCategories() {
  const res = await fetch(`${baseUrl}/api/categories`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch categories");
  return res.json();
}

async function getFeaturedProducts(){
  const res = await fetch(`${baseUrl}/api/products/featured`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch featured products");
    return res.json();
}

export default async function ProductsPage() {
  const [productsJson, categoriesJson, featuredJson] = await Promise.all([
    getProducts(),
    getCategories(),
    getFeaturedProducts(),
  ]);
  // ✅ Unwrap arrays from your API responses
  const products: StorefrontProduct[] = productsJson.products ?? [];
  const categories: CategoryNode[] = categoriesJson.categories ?? [];
  const featured: StorefrontProduct[] = featuredJson.products ?? [];
  console.log("Fetched products:", products);
  return <ProductPageClient products={products} categories={categories} featured={featured} />;
}
