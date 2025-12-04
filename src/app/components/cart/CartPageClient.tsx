"use client"

import { useEffect, useState } from "react";
import { clearCart } from "../../lib/cartClient";
type LineItem = {
    id: string;
    product_id: number;
    variant_id?: number;
    name: string;
    sku: string;
    quantity: number;
    price: number;
    image_url?: string;
    url?: string;
};

type Cart = {
    id: string;
    line_items: {
        physical_items: LineItem[];
        digital_items: LineItem[];
    };
    cart_amount: number;
};

export default function CartPageClient() {
    const [cart, setCart] = useState<Cart | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Fetch cart from API
    const fetchCart = async () => {
        const cartId = localStorage.getItem("cartId");
        if (!cartId) {
            setError("No cart found");
            setLoading(false);
            return;
        }

        try {
            const res = await fetch(`/api/cart/get?cartId=${cartId}`);
            if (!res.ok) throw new Error("Failed to fetch cart");

            const data = await res.json();
            setCart(data.data);
        } catch (err: any) {
            console.error(err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCart();
    }, []);




    const updateCartOnServer = async (lineItemId: string, quantity: number) => {
        if (!cart) return;
        const allItems = [
            ...(cart.line_items.physical_items || []),
            ...(cart.line_items.digital_items || []),
        ];

        const item = allItems.find(i => i.id === lineItemId);

        if (!item) {
            console.error("Line item not found in cart");
            return;
        }

        const { product_id, variant_id } = item;
        try {
            const res = await fetch("/api/cart/update", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    cartId: cart.id,
                    lineItemId,
                    quantity,
                    product_id,
                    variant_id,
                }),
            });

            if (!res.ok) throw new Error("Failed to update item quantity");
            const updatedCart = await res.json();
            setCart(updatedCart.data);
        } catch (err: any) {
            console.error("BC UPDATE LINE ITEM ERROR:", err);
        }
    };

    // Update quantity
    const quantityUpdateTimers: Record<string, NodeJS.Timeout> = {};
    const updateQuantity = (lineItemId: string, quantity: number) => {
        if (!cart) return;

        // Local UI update
        setCart(() => {
            const updatedItems = [
                ...(cart.line_items.physical_items || []),
                ...(cart.line_items.digital_items || []),
            ].map(item =>
                item.id === lineItemId ? { ...item, quantity } : item
            );

            return {
                ...cart,
                line_items: {
                    ...cart.line_items,
                    physical_items: updatedItems.filter(i => i.variant_id),
                    digital_items: updatedItems.filter(i => !i.variant_id),
                }
            };
        });

        // Debounce server update per item
        if (quantityUpdateTimers[lineItemId]) {
            clearTimeout(quantityUpdateTimers[lineItemId]);
        }

        quantityUpdateTimers[lineItemId] = setTimeout(() => {
            updateCartOnServer(lineItemId, quantity);
        }, 400); // delay between 300-500ms ideal
    };

    const handleSubmitCart = async () => {
        // Implement checkout logic here
    }

    if (loading) return <p>Loading cart...</p>;
    // if (error) return <p className="text-red-600">Error: {error}</p>;
    if (!cart) return <p>No items in your cart.</p>;

    const allItems = [
        ...(cart.line_items.physical_items || []),
        ...(cart.line_items.digital_items || []),
    ];
    console.log("Cart Items:", allItems);
    const handleClearCart = async () => {
        try {
            const result = await clearCart();
            setCart(null);
            console.log(result.message);
        } catch (err) {
            console.error("Failed to clear cart:", err);
        }
    }
    return (
        <div className="p-8">
            <h1 className="text-2xl font-bold mb-6">Your Cart</h1>
            <div onClick={() => handleClearCart()}>Clear Cart</div>
            {allItems.length === 0 ? (
                <p>Your cart is empty.</p>
            ) : (
                <div className="flex flex-col gap-6">
                    {allItems.map((item) => (
                        <div
                            key={item.id}
                            className="flex items-center justify-between border rounded-lg p-4 shadow-sm"
                        >
                            <div className="flex items-center gap-4">
                                {item.image_url && (
                                    <img
                                        src={item.image_url}
                                        alt={item.name}
                                        className="w-20 h-20 object-cover rounded"
                                    />
                                )}
                                <div>
                                    <a
                                        href={item.url || "#"}
                                        className="font-semibold hover:underline"
                                    >
                                        {item.name}
                                    </a>
                                    <p className="text-gray-600 text-sm">SKU: {item.sku}</p>
                                    <p className="text-gray-800 font-semibold">
                                        ${item.price}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    className="px-2 py-1 border rounded"
                                    onClick={() =>
                                        updateQuantity(item.id, Math.max(1, item.quantity - 1))
                                    }
                                >
                                    -
                                </button>
                                <span>{item.quantity}</span>
                                <button
                                    className="px-2 py-1 border rounded"
                                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                >
                                    +
                                </button>
                            </div>
                        </div>
                    ))}

                    <div className="text-right text-xl font-bold mt-4">
                        Total: ${cart.cart_amount}
                    </div>
                </div>
            )}
        </div>
    );
}