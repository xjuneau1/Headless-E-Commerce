"use client";
import {useState, useEffect} from "react";
import ProductViewer from "../products/viewer/productviewer";
import PopularProductsBanner from "../banner/products/popularproductsbanner";
import ProductModal from "./viewer/productmodal";

export default function ProductPageClient({ products, categories }: { products: any; categories: any }) {
  const [allProducts, setProducts] = useState<any>(products);
  const [currentProduct, setCurrentProduct] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const setProductsData = (data: any) => {
    setProducts(data);
  }
  const handleShowModal = (show: boolean, id: number) => {
    setShowModal(show);
    const product = allProducts.data.find((p: any) => p.id === id);
    setCurrentProduct(product);
  }
  const handleCloseModal = () => {
    setShowModal(false);
    setCurrentProduct(null);
  }

  useEffect(() => {
    setProductsData(products);
  }, [products]);

  return (
    <>
      {showModal && <ProductModal products={products} currentProduct={currentProduct} setCurrentProduct={setCurrentProduct} handleCloseModal={handleCloseModal}/>}
      <PopularProductsBanner product={products} handleShowModal={handleShowModal}/>
      <ProductViewer product={allProducts} categories={categories} handleShowModal={handleShowModal} />
    </>
  );
}
