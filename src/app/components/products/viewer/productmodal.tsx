"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import { addToCart } from "@/app/lib/cartClient";
import Image from "next/image";

export default function ProductModal({
    currentProduct,
    handleCloseModal
}: {
    currentProduct: any;
    handleCloseModal: () => void;
}) {

    // ---- Extract Option Groups (Size, Color, etc.) ----
    const optionGroups = useMemo(() => {
        const groups: any = {};

        currentProduct?.variants?.forEach((variant: any) => {
            variant.option_values.forEach((ov: any) => {
                if (!groups[ov.option_display_name]) {
                    groups[ov.option_display_name] = new Set();
                }
                groups[ov.option_display_name].add(ov.label);
            });
        });

        // Convert Sets -> arrays
        Object.keys(groups).forEach(key => {
            groups[key] = Array.from(groups[key]);
        });

        return groups;
    }, [currentProduct]);

    // ---- Track User Selected Options ----
    const [selectedOptions, setSelectedOptions] = useState<any>({});

    const handleSelectChange = (optionName: string, value: string) => {
        setSelectedOptions((prev: any) => ({
            ...prev,
            [optionName]: value
        }));
    };

    // ---- Find Matching Variant ----
    const matchedVariant = useMemo(() => {
        if (!currentProduct?.variants) return null;

        return currentProduct.variants.find((variant: any) =>
            variant.option_values.every((ov: any) =>
                selectedOptions[ov.option_display_name] === ov.label
            )
        );
    }, [selectedOptions, currentProduct]);

    const variantId = matchedVariant?.id;
    const variantPrice = matchedVariant?.calculated_price ?? currentProduct?.price;

    // ---- Quantity ----//
    const [quantity, setQuantity] = useState(1);
    const handleQuantityChange = (value: number) => {
        if (value < 1) value = 1;
        setQuantity(value);
    }

    // ---- Add to Cart ----//
    const [addedToCart, setAddedToCart] = useState(false);
    const handleAddToCart = () => {
        if (!variantId) return;
        addToCart({
            productId: currentProduct.id,
            quantity: quantity,
            variantId: variantId
        });
        setAddedToCart(true);
        setTimeout(() => setAddedToCart(false), 2000);
    }

    const modalRef = useRef<HTMLDivElement>(null);

    // Close modal on outside click
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
                handleCloseModal();
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        }
    }, [handleCloseModal]);

    return (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            {addedToCart && (
                <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-green-500 text-white px-4 py-2 rounded shadow-lg z-50">
                    Added to cart!
                </div>
            )}
            <div ref={modalRef} className="bg-white rounded-xl shadow-xl 
                    w-full max-w-4xl 
                    h-[80vh] 
                    relative flex flex-col">

                {/* Close Button */}
                <button
                    className="absolute top-4 right-4 text-gray-600 text-2xl hover:text-gray-800 cursor-pointer z-10"
                    onClick={handleCloseModal}
                >
                    &times;
                </button>



                {/* Scrollable Content */}
                <div className="flex flex-col items-center justify-center md:flex-row flex-1 overflow-auto gap-4 md:gap-6 p-4">
                    {/* Title and Image */}
                    <div className="flex flex-col justify-center w-full h-full">
                        {/* Title */}
                        <h2 className="text-2xl font-bold text-center mb-4 px-4">
                            {currentProduct?.name}
                        </h2>
                        {/* Image */}
                        <div className="w-full flex justify-center items-start">
                            {currentProduct?.images?.length ? (
                                <Image
                                    src={currentProduct.images[0].url_thumbnail}
                                    alt={currentProduct.name}
                                    width={200}
                                    height={200}
                                    className="max-w-full max-h-[50vh] md:h-full md:w-full md:max-h-full rounded-lg object-contain"
                                />
                            ) : (
                                <div className="w-64 h-64 bg-gray-200 flex items-center justify-center rounded-lg">
                                    No image
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Description & Options */}
                    <div className="w-full flex flex-col gap-4 p-2">
                        <p className="text-gray-700 leading-relaxed">
                            {currentProduct?.description.replace(/\<[^>]*\>/g, '')}
                        </p>

                        <p className="text-xl font-semibold">
                            ${variantPrice}
                        </p>
                        <div className="flex flex-col">
                            <span className="block mb-1 font-semibold">Quantity:</span>

                            <div className="flex items-center gap-2">
                                {/* Decrease */}
                                <button
                                    className="px-2 py-1 border rounded"
                                    onClick={() => handleQuantityChange(Math.max(1, quantity - 1))}
                                >
                                    -
                                </button>

                                {/* Number input */}
                                <input
                                    type="number"
                                    min={1}
                                    value={quantity}
                                    onChange={(e) => handleQuantityChange(parseInt(e.target.value))}
                                    className="w-16 text-center border rounded px-2 py-1"
                                />

                                {/* Increase */}
                                <button
                                    className="px-2 py-1 border rounded"
                                    onClick={() => handleQuantityChange(quantity + 1)}
                                >
                                    +
                                </button>
                            </div>
                        </div>


                        {/* Option Dropdowns */}
                        {Object.keys(optionGroups).map((optionName) => (
                            <div key={optionName}>
                                <label className="block mb-1 font-semibold">{optionName}:</label>
                                <select
                                    className="w-full border rounded px-3 py-2"
                                    onChange={(e) => handleSelectChange(optionName, e.target.value)}
                                >
                                    <option value="">Select {optionName}</option>
                                    {optionGroups[optionName].map((value: string) => (
                                        <option key={value} value={value}>
                                            {value}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        ))}

                        {/* Add to Cart */}
                        <button
                            disabled={!variantId}
                            onClick={() => handleAddToCart()}
                            className={`w-full mt-4 px-4 py-3 rounded text-white text-center ${variantId
                                ? "bg-blue-600 hover:bg-blue-700"
                                : "bg-gray-400 cursor-not-allowed"
                                }`}
                        >
                            {variantId ? "Add to Cart" : "Select Options"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );

}
