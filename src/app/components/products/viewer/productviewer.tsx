"use client";
import { FaArrowRight, FaArrowLeft } from "react-icons/fa";
import Image from "next/image";
import { useState } from "react";
import FilterBar from "./filterbar";
import Featured from "./featured";
import { useCart } from "../../cart/CartContext";
export default function ProductViewer({ product, categories }: { product: any, categories: any }) {
    const {addToCart, cart} = useCart();
    const addToCartAndLog = (product: any) => {
        addToCart(product, 1)
        console.log("Current Cart", cart)
    }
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
        const filtered = product.data.filter((product: any) => product.categories?.some((catId: any) => catId === id));
        setFilteredProducts(filtered);
    }
    const featured = product.data.filter((product: any) => product.is_featured);

    return (
        <div className="flex flex-col w-full h-full border-t border-black">
            <div className="flex flex-col md:flex-row m-4 rounded-lg shadow-lg">
                <FilterBar categories={categories} showByCategory={showByCategory} />

                <div className="flex flex-col justify-center w-full p-8 gap-8">

                    <div className="w-full">
                        <Featured featured={featured} />
                    </div>

                    <div className="flex flex-wrap justify-center gap-8">
                        {filteredProducts.length === 0 ? (

                            <div className="flex flex-col items-center justify-between w-full sm:w-[300px] md:w-[320px] lg:w-[350px] border rounded-lg p-6 shadow-sm">
                                <h2 className="text-lg text-center font-semibold">No Products Found</h2>
                                <div className="w-[200px] h-[200px] mt-4 rounded-lg bg-gray-200 flex items-center justify-center text-sm text-gray-500 overflow-hidden">
                                    No image
                                </div>
                                <div className="mt-4">
                                    <span className="text-gray-600 font-semibold">Unavailable</span>
                                </div>
                                <div className="flex flex-row mt-3">
                                    <button
                                        className="m-2 p-2 text-sm text-gray-400 cursor-not-allowed"
                                        disabled
                                    >
                                        <FaArrowLeft />
                                    </button>
                                    <button
                                        className="m-2 p-2 text-sm text-gray-400 cursor-not-allowed"
                                        disabled
                                    >
                                        <FaArrowRight />
                                    </button>
                                </div>
                                <p className="mt-3 text-gray-600">$0.00</p>
                                <div className="text-gray-500">Add to Cart</div>
                            </div>
                        ) : (
                            filteredProducts.map((product: any) => {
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
                                        <div onClick={()=> addToCartAndLog(product)} className="hover:cursor-pointer text-blue-600">Add to Cart</div>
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