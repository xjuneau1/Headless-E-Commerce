"use client";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";

export default function Featured({
  featured,
  handleShowModal,
}: {
  featured: StorefrontProduct[];
  handleShowModal: (show: boolean, id: number) => void;
}) {
  if (!featured || featured.length === 0) return null;
    
  return (
    <>
      {featured.length === 1 && (
        <div className="flex flex-col md:flex-row p-4 justify-center">
          {featured.map((product) => (
            <FeaturedCard
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="small"
            />
          ))}
        </div>
      )}

      {featured.length > 1 && featured.length < 3 && (
        <div className="flex flex-col md:flex-row p-4 gap-8 justify-center">
          {featured.map((product) => (
            <FeaturedCard
              key={product.entityId}
              product={product}
              handleShowModal={handleShowModal}
              size="small"
            />
          ))}
        </div>
      )}

      {featured.length >= 3 && (
        <div className="flex flex-col justify-center p-2 w-full">
          <div className="flex flex-row justify-center w-full gap-6">
            {featured.map((product) => (
              <FeaturedCard
                key={product.entityId}
                product={product}
                handleShowModal={handleShowModal}
                size="large"
              />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function FeaturedCard({
  product,
  size,
  handleShowModal,
}: {
  product: StorefrontProduct;
  size: "small" | "large";
  handleShowModal: (show: boolean, id: number) => void;
}) {
  const imgSize = size === "small" ? 200 : 300;
  const padding = size === "small" ? "p-6" : "p-8";
  const textSize = size === "small" ? "text-md" : "text-lg";

  const productId = product.entityId;

  const price =
    product.prices?.salePrice?.value ??
    product.prices?.price?.value ??
    null;

  const imgUrl = product.defaultImage?.url ?? null;

  return (
    <div className={`flex flex-col items-center justify-between border rounded-2xl ${padding} shadow-sm bg-white hover:shadow-md transition-shadow w-full h-full`}>
      <h2 className={`${textSize} text-center font-semibold`}>{product.name}</h2>

      {imgUrl ? (
        <img
          width={imgSize}
          height={imgSize}
          src={imgUrl}
          alt={product.defaultImage?.altText ?? product.name}
          className="mt-4 rounded-lg object-contain"
        />
      ) : (
        <div
          className="mt-4 rounded-lg bg-gray-200 flex items-center justify-center text-sm text-gray-500 overflow-hidden"
          style={{ width: imgSize, height: imgSize }}
        >
          No image
        </div>
      )}
      

      <p className="mt-3 text-gray-600">
        {price !== null ? `$${price.toFixed(2)}` : "Price unavailable"}
      </p>

      <div onClick={() => handleShowModal(true, productId)} className="text-blue-600 hover:cursor-pointer">
        View Product
      </div>
    </div>
  );
}
