"use client";
import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import { useState } from "react";
import { Product } from "../../../../interfaces/Product";
import Image from "next/image";
import FilterBar from "./filterbar";
import Featured from "./featured";
import { Category } from "@/interfaces/Category";
export default function ProductViewer({ product, categories, handleShowModal }: { product: {data: Product[]}, categories: {data: Category[]}, handleShowModal: (show: boolean, id: number) => void }) {
   
    const [filteredProducts, setFilteredProducts] = useState(product?.data || []);

    const [currentIndices, setCurrentIndices] = useState<{ [key: string]: number }>({});
    const nextImage = (productId: number) => {
        const currentIndex = currentIndices[productId] || 0;
        const product = filteredProducts.find((p: Product) => p.id === productId);
        if (!product || !product.images || product.images.length === 0) return;

        const totalImages = product.images.length;
        const newIndex = (currentIndex + 1) % totalImages;
        setCurrentIndices((prev) => ({ ...prev, [productId]: newIndex }));
    };

    const prevImage = (productId: number) => {
        const currentIndex = currentIndices[productId] || 0;
        const product = filteredProducts.find((p: Product) => p.id === productId);
        if (!product || !product.images || product.images.length === 0) return;

        const totalImages = product.images.length;
        const newIndex = (currentIndex - 1 + totalImages) % totalImages;
        setCurrentIndices((prev) => ({ ...prev, [productId]: newIndex }));
    }
    const showByCategory = (id: number) => {
        const filtered = product.data.filter((product: Product) => product.categories?.some((catId: number) => catId === id));
        setFilteredProducts(filtered);
    }
    const featured = product.data.filter((product: Product) => product.is_featured);

    return (
        <div className="flex flex-col w-full h-full border-t border-black">
            <div className="flex flex-col md:flex-row m-4 rounded-lg shadow-lg">
                <FilterBar categories={categories} showByCategory={showByCategory} />

                <div className="flex flex-col justify-center w-full p-8 gap-8">

                    <div className="w-full">
                        <Featured featured={featured} handleShowModal={handleShowModal}/>
                    </div>

                    <div className="flex flex-wrap justify-center gap-8">
                        {filteredProducts.length === 0 ? (
                            <div className="flex flex-col items-center justify-center w-full border rounded-lg p-6 shadow-sm">
                                <h2 className="text-lg h-64 font-semibold">No Products Found</h2>
                            </div>
                        ) : (
                            filteredProducts.map((product: Product) => {
                                const productId = product.id;
                                const currentIndex = currentIndices[productId] || 0;
                                const hasValidImage =
                                    product.images &&
                                    product.images.length > currentIndex &&
                                    product.images[currentIndex];
                                const inStock = product.inventory_level > 0;

                                return (
                                    <div
                                        className="flex flex-col items-center justify-between w-full sm:w-[300px] md:w-[320px] lg:w-[350px] border rounded-lg p-6 shadow-sm"
                                        key={productId}
                                    >
                                        <h2 className="text-lg text-center font-semibold">{product.name}</h2>
                                        {hasValidImage ? (
                                            <Image
                                                width={200}
                                                height={200}
                                                src={product.images[currentIndex].url_thumbnail}
                                                alt={product.name}
                                                className="mt-4 rounded-lg object-contain"
                                            />
                                        ) : (
                                            <div className="w-[200px] h-[200px] mt-4 rounded-lg bg-gray-200 flex items-center justify-center text-sm text-gray-500 overflow-hidden">
                                                No image
                                            </div>
                                        )}
                                        <div className="mt-4">
                                            {inStock ? (
                                                <span className="text-green-600 font-semibold">In Stock</span>
                                            ) : (
                                                <span className="text-red-600 font-semibold">Out of Stock</span>
                                            )}
                                        </div>
                                        <div className="flex flex-row mt-3">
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
                                        <p className="mt-3 text-gray-600 ">${product.price}</p>
                                        <div onClick={() => handleShowModal( true, productId )} className="hover:cursor-pointer text-blue-600">View Product</div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>



    )
}