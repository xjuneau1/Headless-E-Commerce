import About from "./components/home/about";
import Products from "./components/home/products";
import Welcome from "./components/home/welcome";
import { StorefrontProduct } from "@/interfaces/StorefrontProduct";
const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

async function getProducts() {
  const res = await fetch(`${baseUrl}/api/products`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch products");
  return res.json();
}

export default async function HomePage (){
  const [productsJson] = await Promise.all([
    getProducts(),
  ]);
  const products: StorefrontProduct[] = productsJson.products ?? [];

  return (
    <div className="w-full h-full overflow-hidden flex flex-col items-center">
      
      <Welcome />
      <Products products={products}/>
      
      <About />
    </div>
  )
}