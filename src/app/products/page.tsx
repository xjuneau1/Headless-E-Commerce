import React from "react";
import Image from "next/image"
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
    <main className="p-8">
      <h1 className="text-2xl font-bold mb-4">Products</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {products?.data?.map((product: any) => (
          <div
            key={product.id}
            className="border rounded-lg p-4 shadow hover:shadow-lg transition"
          >
            <h2 className="font-semibold">{product.name}</h2>
            {product.images?.[0] && (
              <Image
                src={product.images[0].url_standard}
                alt={product.name}
                height={200}
                width={200}
                className="mt-2 rounded"
              />
            )}
            <p className="mt-2 text-gray-600">{product.price}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
