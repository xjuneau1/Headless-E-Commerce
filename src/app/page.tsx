import About from "./components/home/about";
import Products from "./components/home/products";
import Welcome from "./components/home/welcome";
import { StorefrontProduct } from "@/interfaces/StorefrontProduct";

import { headers } from "next/headers";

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

export default async function HomePage() {
  const [productsJson] = await Promise.all([
    getProducts(),
  ]);
  const products: StorefrontProduct[] = productsJson.products ?? [];

  return (
    <div className="w-full h-full overflow-hidden flex flex-col items-center">

      <Welcome />
      <About />
      <Products products={products} />

      
    </div>
  )
}
