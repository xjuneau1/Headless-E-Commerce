"use client";
import { useState, useEffect } from "react";
import ProductViewer from "../products/viewer/productviewer";
import ProductModal from "./viewer/productmodal";
import Featured from "../products/viewer/featured";
import FeaturedBanner from "./viewer/featuredbanner";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import ProductsBanner from "../banner/productsbanner";

type ShowModalOpts = { startOnSuccess?: boolean };

export default function ProductPageClient({
  products,
  categories,
  featured,
}: {
  products: StorefrontProduct[];
  categories: CategoryNode[];
  featured: StorefrontProduct[];
}) {
  const [allProducts, setProducts] = useState<StorefrontProduct[]>(products);
  const [currentProduct, setCurrentProduct] = useState<StorefrontProduct | null>(null);
  const [showModal, setShowModal] = useState(false);

  const handleShowModal = (show: boolean, id: number, opts?: ShowModalOpts) => {
    setShowModal(show);

    const p = allProducts.find((x) => x.entityId === id) || null;
    setCurrentProduct(p);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setCurrentProduct(null);
  };

  useEffect(() => {
    setProducts(products);
  }, [products]);

  return (
    <>
      {showModal && currentProduct && (
        <ProductModal
          products={allProducts}
          currentProduct={currentProduct}
          handleCloseModal={handleCloseModal}
        />
      )}
      <FeaturedBanner count={featured.length} />
      <Featured featured={featured} handleShowModal={handleShowModal} />
      <ProductsBanner />
      <ProductViewer
        products={allProducts}
        categories={categories}
        handleShowModal={handleShowModal}
      />
    </>
  );
}
