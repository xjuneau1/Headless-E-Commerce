"use client";
import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import Image from "next/image";
import { useState } from "react";
import FilterBar from "./filterbar";
import Featured from "./featured";
import { all } from "axios";
export default function ProductViewer({ product, categories }: { product: any, categories: any }) {
    const [filteredProducts, setFilteredProducts] = useState(product?.data || []);
    
    const [currentIndices, setCurrentIndices] = useState<{ [key: string]: number }>({});
    const nextImage = (productId: string) => {
        const currentIndex = currentIndices[productId] || 0;
        const product = filteredProducts.find((p: any) => p.id === productId);
        if (!product || !product.images || product.images.length === 0) return;

        const totalImages = product.images.length;
        const newIndex = (currentIndex + 1) % totalImages;
        setCurrentIndices((prev) => ({ ...prev, [productId]: newIndex }));
    };

    const prevImage = (productId: string) => {
        const currentIndex = currentIndices[productId] || 0;
        const product = filteredProducts.find((p: any) => p.id === productId);
        if (!product || !product.images || product.images.length === 0) return;

        const totalImages = product.images.length;
        const newIndex = (currentIndex - 1 + totalImages) % totalImages;
        setCurrentIndices((prev) => ({ ...prev, [productId]: newIndex }));
    }
    const showByCategory = (id: any) => {
        const filtered = product.data.filter((product: any ) => product.categories?.some((catId: any) => catId === id));
        setFilteredProducts(filtered);
    }
    return (
        <div className="flex flex-col items-center w-full h-full border-t border-black">
            <div className="flex w-full border-b p-8">Popular/SALE</div>
            <div className="flex flex-col md:flex-row">
                <FilterBar categories={categories} showByCategory={showByCategory} />
                <div className="flex flex-wrap justify-center gap-16 p-8">
                    <Featured />
                    {filteredProducts.map((product: any) => {
                        const productId = product.id;
                        const currentIndex = currentIndices[productId] || 0;
                        const hasValidImage = product.images && product.images.length > currentIndex && product.images[currentIndex];
                        const inStock = product.inventory_level > 0
                        return (
                            <div className="flex flex-col items-center w-full md:w-1/3 border rounded p-4" key={productId}>
                                <h2 className="text-md text-center font-semibold">{product.name}</h2>
                                {hasValidImage ? (
                                    <Image
                                        width={200}
                                        height={200}
                                        src={product.images[currentIndex].url_thumbnail}
                                        alt={product.name}
                                        className="mt-2 rounded"
                                    />
                                ) : (
                                    <div className="w-[200px] h-[200px] mt-2 rounded bg-gray-200 flex items-center justify-center text-sm text-gray-500">
                                        No image
                                    </div>
                                )}
                                <div>
                                    {inStock ? (
                                        <span className="text-green-600 font-semibold">In Stock</span>
                                    ) : (
                                        <span className="text-red-600 font-semibold">Out of Stock</span>
                                    )}
                                </div>
                                <div className="flex flex-row mt-2">
                                    <button
                                        onClick={() => prevImage(productId)}
                                        className="m-2 p-2 text-sm text-black hover:cursor-pointer hover:scale-110 transition-transform"
                                        disabled={!product.images || product.images.length === 0}
                                    >
                                        <FaArrowLeft />
                                    </button>
                                    <button
                                        onClick={() => nextImage(productId)}
                                        className="m-2 p-2 text-sm text-black hover:cursor-pointer hover:scale-110 transition-transform"
                                        disabled={!product.images || product.images.length === 0}
                                    >
                                        <FaArrowRight />
                                    </button>
                                </div>
                                <p className="mt-2 text-gray-600 ">${product.price}</p>
                                <div className="hover:cursor-pointer">Add to Cart</div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    )
}