import Image from "next/image";
import React, { useState, useEffect, useCallback } from "react";
import { Product } from "../../../../interfaces/Product";
export default function PopularProductsBanner({ product, handleShowModal }: { product: {data: Product[]}, handleShowModal: (show: boolean, id: number) => void }) {
    const allProducts = product?.data || [];
    const mostPopular = allProducts.filter((product: Product) => product.view_count >= 200);
    const [current, setCurrent] = useState(0);

    const nextSlide = useCallback(() => { setCurrent((prev) => (prev + 1) % mostPopular.length); }, [mostPopular.length]);
    const prevSlide = () =>
        setCurrent((prev) => (prev - 1 + mostPopular.length) % mostPopular.length);
    useEffect(() => {
        const interval = setInterval(nextSlide, 8000);
        return () => clearInterval(interval);
    }, [nextSlide]);
    const [touchStart, setTouchStart] = useState(0);
    const [touchEnd, setTouchEnd] = useState(0);

    const minSwipeDistance = 50;

    const handleTouchStart = (e : React.TouchEvent<HTMLDivElement>) => {
        setTouchEnd(0);
        setTouchStart(e.targetTouches[0].clientX);
    };

    const handleTouchMove = (e : React.TouchEvent<HTMLDivElement>) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };

    const handleTouchEnd = () => {
        if (!touchStart || !touchEnd) return;
        const distance = touchStart - touchEnd;
        if (distance > minSwipeDistance) {

            nextSlide();
        } else if (distance < -minSwipeDistance) {

            prevSlide();
        }
    };

    return (
        <>
            <div className="flex flex-col w-full overflow-hidden relative">
                <div className="self-center text-xl md:text-3xl mt-8">Our Most Popular Products</div>
                <div
                    className="flex transition-transform duration-500"
                    style={{ transform: `translateX(-${current * 100}%)` }}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                >
                    {mostPopular.length > 0 &&
                        mostPopular.map((product: Product) => (
                            <div
                                key={product.id}
                                className="w-full h-full flex-shrink-0 py-3 md:py-8"
                            >
                                {product.description ? (
                                    <div className="flex flex-col md:flex-row justify-center items-center w-full h-full px-3 md:px-8 lg:px-12">
                                        <div className="md:w-1/2 p-3">
                                            <h1 className="text-xl md:text-2xl font-bold mb-3">
                                                {product.name}
                                            </h1>
                                            <p
                                                className="text-sm md:text-base mb-4 leading-relaxed"
                                                
                                            >
                                                {product.description?.replace(/<[^>]+>/g, '').slice(0, 200).concat("...")}
                                            </p>
                                            <button onClick={() => handleShowModal( true, product.id )} className="bg-[#ffb923] text-white px-4 py-2 rounded hover:bg-[#e6a317] transition duration-300 text-sm md:text-base">
                                                Shop Now
                                            </button>
                                        </div>

                                        <div className="w-1/2 md:w-3/8 p-3">
                                            {product.images && product.images.length > 0 ? (
                                                <Image
                                                    src={product.images[0].url_standard}
                                                    alt={product.name}
                                                    width={600}
                                                    height={400}
                                                    className="w-full h-auto rounded"
                                                />
                                            ) : (
                                                <div className="w-full h-48 bg-gray-200 flex items-center justify-center text-gray-500 text-sm">
                                                    No image available
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex justify-center items-center w-full h-48 bg-gray-200 text-gray-500 text-sm">
                                        No description available
                                    </div>
                                )}
                            </div>
                        ))}
                </div>

                {/* Slider Controls */}
                <button
                    onClick={prevSlide}
                    className="hidden md:flex absolute text-6xl roboto-regular left-4 top-1/2 -translate-y-1/2 py-2 px-4 hover:cursor-pointer hover:text-[#ffb923] duration-300 z-20"
                >
                    ‹
                </button>
                <button
                    onClick={nextSlide}
                    className="hidden md:flex absolute text-6xl roboto-regular right-4 top-1/2 -translate-y-1/2 py-2 px-4 hover:cursor-pointer hover:text-[#ffb923] duration-300 z-20"
                >
                    ›
                </button>
            </div>
        </>

    );
}