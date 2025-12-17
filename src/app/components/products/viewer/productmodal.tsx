"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { addToCart } from "@/app/lib/cartClient";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Product, Variant, OptionValue, ProductModalProps } from "@/interfaces/Product";

export default function ProductModal({
    products,
    currentProduct,
    setCurrentProduct,
    handleCloseModal,
}: ProductModalProps) {
    const optionGroups = useMemo<Record<string, string[]>>(() => {
        const groups: Record<string, Set<string>> = {};

        currentProduct?.variants?.forEach((variant: Variant) => {
            variant.option_values.forEach((ov: OptionValue) => {
                if (!groups[ov.option_display_name]) {
                    groups[ov.option_display_name] = new Set();
                }
                groups[ov.option_display_name].add(ov.label);
            });
        });

        const result: Record<string, string[]> = {};
        Object.keys(groups).forEach((key) => {
            result[key] = Array.from(groups[key]);
        });

        return result;
    }, [currentProduct]);

    const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
    const handleSelectChange = (optionName: string, value: string) => {
        setSelectedOptions((prev) => ({
            ...prev,
            [optionName]: value,
        }));
    };

    const matchedVariant = useMemo(() => {
        if (!currentProduct?.variants) return null;
        return currentProduct.variants.find((variant: Variant) =>
            variant.option_values.every((ov: OptionValue) =>
                selectedOptions[ov.option_display_name] === ov.label
            )
        );
    }, [selectedOptions, currentProduct]);

    const variantId = matchedVariant?.id;
    const variantPrice = matchedVariant?.calculated_price ?? currentProduct?.price;

    const [quantity, setQuantity] = useState(1);
    const handleQuantityChange = (value: number) => {
        setQuantity(Math.max(1, value));
    };

    const [step, setStep] = useState<"product" | "success">("product");

    const handleAddToCart = async () => {
        if (!variantId) return;
        await addToCart({
            productId: currentProduct.id,
            variantId,
            quantity,
        });
        setStep("success");
        // setTimeout(() => {
        //     handleCloseModal();
        //     window.location.href = "/cart";
        // }, 2000);
    };
    const handleGoBack = () => {
        setStep("product");
    }
    const handleSelectNewProduct = (id: number) => {
        const product = products.data.find((p: Product) => p.id === id);
        if (product) {
            setStep("product");
            setCurrentProduct(product);
        }
    }
    const modalRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        handleSetRelatedProducts(currentProduct?.categories?.[0]);
        const handleClickOutside = (event: MouseEvent) => {
            if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
                handleCloseModal();
            }
        };
        document.addEventListener("click", handleClickOutside);
        return () => document.removeEventListener("click", handleClickOutside);
    }, [handleCloseModal]);
    const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);

    function handleSetRelatedProducts(id: number) {
        const filtered = products.data.filter((product: Product) => product.categories?.some((catId: number) => catId === id));
        setRelatedProducts(filtered);
    }
    return (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div ref={modalRef} className="bg-white rounded-xl shadow-xl w-full max-w-4xl h-[80vh] relative flex flex-col overflow-hidden">
                <AnimatePresence mode="wait">
                    {step === "success" && (
                        <motion.div
                            key="success"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white"
                        >
                            <div onClick={() => handleGoBack()} className="absolute top-1 left-1 px-2 mt-4 mx-4 font-semibold border-b hover:border-b-2 hover:cursor-pointer">Go Back</div>
                            <h2 className="text-2xl font-bold mb-4">Added to Cart</h2>
                            <Link
                                href="/cart"
                                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded"
                            >
                                Go to Cart
                            </Link>
                            {relatedProducts.length > 0 && (
                                <div className="mt-8 w-full px-8">
                                    <h3 className="text-xl font-semibold mb-4">You might also like</h3>
                                    <div className="flex flex-wrap gap-4">
                                        {relatedProducts.slice(0, 4).map((product: Product) => (
                                            <div key={product.id} className="w-40 flex flex-col items-center">
                                                {product.images && product.images.length > 0 ? (
                                                    <Image
                                                        src={product.images[0].url_thumbnail}
                                                        alt={product.name}
                                                        width={150}
                                                        height={150}
                                                        className="rounded-lg object-contain hover:cursor-pointer"
                                                        onClick={() => handleSelectNewProduct(product.id)}
                                                    />
                                                ) : (
                                                    <div className="w-40 h-40 bg-gray-200 flex items-center justify-center rounded-lg">
                                                        No image
                                                    </div>
                                                )}
                                                <span className="mt-2 text-center">{product.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </motion.div>
                    )}

                    {step === "product" && (
                        <motion.div
                            key="product"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            className="flex flex-col flex-1"
                        >
                            <button
                                className="absolute top-4 right-4 text-gray-600 text-2xl hover:text-gray-800 cursor-pointer z-10"
                                onClick={handleCloseModal}
                            >
                                &times;
                            </button>

                            <div className="flex flex-col items-center justify-center md:flex-row flex-1 overflow-auto gap-6 p-4">
                                <div className="flex flex-col justify-center w-full h-full">
                                    <h2 className="text-2xl font-bold text-center mb-4 px-4">
                                        {currentProduct?.name}
                                    </h2>

                                    <div className="w-full flex justify-center items-start">
                                        {currentProduct?.images?.length ? (
                                            <Image
                                                src={currentProduct.images[0].url_thumbnail}
                                                alt={currentProduct.name}
                                                width={300}
                                                height={300}
                                                className="max-w-full max-h-[50vh] rounded-lg object-contain"
                                            />
                                        ) : (
                                            <div className="w-64 h-64 bg-gray-200 flex items-center justify-center rounded-lg">
                                                No image
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="w-full flex flex-col gap-4 p-2">
                                    <p className="text-gray-700 leading-relaxed">
                                        {currentProduct?.description.replace(/\<[^>]*\>/g, "")}
                                    </p>

                                    <p className="text-xl font-semibold">${variantPrice}</p>

                                    <div className="flex flex-col">
                                        <span className="block mb-1 font-semibold">Quantity:</span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                className="px-4 py-2 border rounded hover:cursor-pointer"
                                                onClick={() => handleQuantityChange(quantity - 1)}
                                            >
                                                -
                                            </button>
                                            <div className="px-4 py-2 border rounded">{quantity}</div>
                                            <button
                                                className="px-4 py-2 border rounded hover:cursor-pointer"
                                                onClick={() => handleQuantityChange(quantity + 1)}
                                            >
                                                +
                                            </button>
                                        </div>
                                    </div>

                                    {Object.keys(optionGroups).map(optionName => (
                                        <div key={optionName}>
                                            <label className="block mb-1 font-semibold">{optionName}:</label>
                                            <select
                                                className="w-full border rounded px-3 py-2 hover:cursor-pointer"
                                                onChange={e => handleSelectChange(optionName, e.target.value)}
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

                                    <button
                                        disabled={!variantId}
                                        onClick={handleAddToCart}
                                        className={`w-full mt-4 px-4 py-3 rounded text-white ${variantId ? "bg-blue-600 hover:bg-blue-700 hover:cursor-pointer" : "bg-gray-400 cursor-not-allowed"}`}
                                    >
                                        {variantId ? "Add to Cart" : "Select Options"}
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
