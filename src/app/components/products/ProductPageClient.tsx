"use client";
import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import ProductViewer from "../products/viewer/productviewer";
import ProductModal from "./viewer/productmodal";
import Featured from "../products/viewer/featured";
import FeaturedBanner from "./viewer/featuredbanner";
import type { StorefrontProduct } from "@/interfaces/StorefrontProduct";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import ProductsBanner from "../banner/productsbanner";

type ShowModalOpts = { startOnSuccess?: boolean; focusOptionsOnOpen?: boolean };

export default function ProductPageClient({
  products,
  categories,
  featured,
  initialSearchQuery = "",
  initialCategoryIds = [],
  initialBrandNames = [],
}: {
  products: StorefrontProduct[];
  categories: CategoryNode[];
  featured: StorefrontProduct[];
  initialSearchQuery?: string;
  initialCategoryIds?: number[];
  initialBrandNames?: string[];
}) {
  const [allProducts, setProducts] = useState<StorefrontProduct[]>(products);
  const [currentProduct, setCurrentProduct] = useState<StorefrontProduct | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalOpts, setModalOpts] = useState<ShowModalOpts>({});
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);

  const modalProducts = useMemo(() => {
    const map = new Map<number, StorefrontProduct>();
    for (const p of allProducts) map.set(p.entityId, p);
    for (const p of featured) {
      if (!map.has(p.entityId)) map.set(p.entityId, p);
    }
    return Array.from(map.values());
  }, [allProducts, featured]);

  const handleShowModal = (
    show: boolean,
    id: number,
    opts?: ShowModalOpts,
    seedProduct?: StorefrontProduct
  ) => {
    setShowModal(show);
    setModalOpts(opts ?? {});

    const p = modalProducts.find((x) => x.entityId === id) || seedProduct || null;
    setCurrentProduct(p);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setCurrentProduct(null);
    setModalOpts({});
  };

  useEffect(() => {
    setProducts(products);
  }, [products]);

  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  return (
    <>
      {showModal && currentProduct && (
        <ProductModal
          products={modalProducts}
          currentProduct={currentProduct}
          handleCloseModal={handleCloseModal}
          focusOptionsOnOpen={!!modalOpts.focusOptionsOnOpen}
        />
      )}
      
      <ProductsBanner />
      <ProductViewer
        products={allProducts}
        categories={categories}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        initialCategoryIds={initialCategoryIds}
        initialBrandNames={initialBrandNames}
        handleShowModal={handleShowModal}
      />
      <FeaturedBanner count={featured.length} />
      <Featured featured={featured} handleShowModal={handleShowModal} />
    </>
  );
}
