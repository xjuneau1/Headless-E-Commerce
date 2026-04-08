import ProductPageClient from "../components/products/ProductPageClient";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import { siteConfig } from "../lib/siteConfig";

const baseUrl = siteConfig.company.siteUrl;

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

async function getFeaturedProducts() {
  const res = await fetch(`${baseUrl}/api/products/featured?limit=24`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch featured products");
  return res.json();
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; categoryId?: string | string[]; brand?: string | string[] }>;
}) {
  const sp = await searchParams;
  const initialSearchQuery = String(Array.isArray(sp?.q) ? sp.q[0] ?? "" : sp?.q ?? "").trim();
  const rawCategoryId = String(
    Array.isArray(sp?.categoryId) ? sp.categoryId[0] ?? "" : sp?.categoryId ?? ""
  ).trim();
  const parsedCategoryId = Number(rawCategoryId);
  const initialCategoryIds = Number.isFinite(parsedCategoryId) && parsedCategoryId > 0
    ? [parsedCategoryId]
    : [];
  const initialBrandNames = (Array.isArray(sp?.brand) ? sp.brand : [sp?.brand])
    .flatMap((value) => String(value ?? "").split(","))
    .map((value) => value.trim())
    .filter(Boolean);

  const [productsJson, categoriesJson, featuredJson] = await Promise.all([
    getProducts(),
    getCategories(),
    getFeaturedProducts(),
  ]);

  const products: StorefrontProduct[] = productsJson.products ?? [];
  const categories: CategoryNode[] = categoriesJson.categories ?? [];
  const featured: StorefrontProduct[] = featuredJson.products ?? [];

  return (
    <ProductPageClient
      products={products}
      categories={categories}
      featured={featured}
      initialSearchQuery={initialSearchQuery}
      initialCategoryIds={initialCategoryIds}
      initialBrandNames={initialBrandNames}
    />
  );
}
