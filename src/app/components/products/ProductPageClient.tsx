"use client";
import { useState, useEffect } from "react";
import ProductViewer from "../products/viewer/productviewer";
import ProductModal from "./viewer/productmodal";
import Featured from "../products/viewer/featured";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";

export default function ProductPageClient({
  products,
  categories,
  featured
}: {
  products: StorefrontProduct[];
  categories: CategoryNode[];
  featured: StorefrontProduct[];
}) {
  const [allProducts, setProducts] = useState<StorefrontProduct[]>(products);
  const [currentProduct, setCurrentProduct] = useState<StorefrontProduct | null>(null);
  const [showModal, setShowModal] = useState(false);

  const handleShowModal = (show: boolean, id: number) => {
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
          setCurrentProduct={setCurrentProduct}
          handleCloseModal={handleCloseModal}
        />
      )}

      {/* PopularProductsBanner also must be updated */}
      {/* <PopularProductsBanner product={allProducts} handleShowModal={handleShowModal} /> */}
      <Featured handleShowModal={handleShowModal} featured={featured}/>
      <ProductViewer
        products={allProducts}
        categories={categories}
        handleShowModal={handleShowModal}
      />
    </>
  );
}
