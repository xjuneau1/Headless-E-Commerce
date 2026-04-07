import About from "./components/home/about";
import LogoBanner from "./components/home/banner/LogoBanner";
import Products from "./components/home/products";
import Welcome from "./components/home/welcome";
import { StorefrontProduct } from "@/interfaces/StorefrontProduct";

import { headers } from "next/headers";

const BRAND_PAGE_LIMIT = 50;
const BRAND_PAGE_MAX = 60;

async function getProducts() {
  const headersList = await headers();
  const host = headersList.get("host");
  const protocol = process.env.NODE_ENV === "development" ? "http" : "https";

  const res = await fetch(`${protocol}://${host}/api/products`, {
    cache: "no-store",
  });

  const text = await res.text();

  if (!res.ok) {
    console.error("GET /api/products failed:", res.status, text);
    throw new Error(`Failed to fetch products: ${res.status}`);
  }

  return JSON.parse(text);
}

async function getAllProductBrandNames(): Promise<string[]> {
  const headersList = await headers();
  const host = headersList.get("host");
  const protocol = process.env.NODE_ENV === "development" ? "http" : "https";

  const brands = new Set<string>();
  let after: string | null = null;

  for (let page = 0; page < BRAND_PAGE_MAX; page += 1) {
    const sp = new URLSearchParams();
    sp.set("limit", String(BRAND_PAGE_LIMIT));
    if (after) sp.set("after", after);

    const res = await fetch(`${protocol}://${host}/api/products?${sp.toString()}`, {
      cache: "no-store",
    });

    const text = await res.text();
    if (!res.ok) {
      console.error("GET /api/products brand scan failed:", res.status, text);
      break;
    }

    const json = JSON.parse(text);
    const products = (json?.products ?? []) as StorefrontProduct[];
    for (const product of products) {
      const brandName = String((product as any)?.brand?.name ?? "").trim();
      if (brandName) brands.add(brandName);
    }

    const pageInfo = json?.pageInfo ?? null;
    if (!pageInfo?.hasNextPage || !pageInfo?.endCursor) break;
    after = String(pageInfo.endCursor);
  }

  return Array.from(brands);
}

export default async function HomePage() {
  const [productsJson, allBrandNames] = await Promise.all([
    getProducts(),
    getAllProductBrandNames(),
  ]);
  const products: StorefrontProduct[] = productsJson.products ?? [];
  const productBrandNames = allBrandNames.length > 0 ? allBrandNames : Array.from(
    new Set(
      products
        .map((product) => String((product as any)?.brand?.name ?? "").trim())
        .filter((name) => name.length > 0)
    )
  );

  return (
    <div className="w-full h-full overflow-hidden flex flex-col items-center">

      <Welcome />
      <LogoBanner brandNames={productBrandNames} />
      <Products products={products} />
      <About />
      
      
    </div>
  )
}
