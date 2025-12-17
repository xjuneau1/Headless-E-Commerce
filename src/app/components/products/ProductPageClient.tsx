"use client";
import { useState, useEffect } from "react";
import ProductViewer from "../products/viewer/productviewer";
import PopularProductsBanner from "../banner/products/popularproductsbanner";
import ProductModal from "./viewer/productmodal";
import { Product, ProductPageClientProps } from "@/interfaces/Product";

export default function ProductPageClient({
  products,
  categories,
}: ProductPageClientProps) {
  const [allProducts, setProducts] = useState<{ data: Product[] }>(products);
  const [currentProduct, setCurrentProduct] = useState<Product | null>(null);
  const [showModal, setShowModal] = useState(false);

  const setProductsData = (data: { data: Product[] }) => {
    setProducts(data);
  };

  const handleShowModal = (show: boolean, id: number) => {
    setShowModal(show);
    const product = allProducts.data.find((p) => p.id === id) || null;
    setCurrentProduct(product);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setCurrentProduct(null);
  };

  useEffect(() => {
    setProductsData(products);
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
      <PopularProductsBanner
        product={allProducts}
        handleShowModal={handleShowModal}
      />
      <ProductViewer
        product={allProducts}
        categories={categories}
        handleShowModal={handleShowModal}
      />
    </>
  );
}