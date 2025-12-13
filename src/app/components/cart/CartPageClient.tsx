"use client";

import { useEffect, useState } from "react";

type LineItem = {
    id: string;
    product_id: number;
    variant_id?: number;
    name: string;
    sku: string;
    quantity: number;
    price: number | string | null;
    calculated_price: number | string | null;
    sale_price: number | string | null;
    list_price: number | string | null;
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
    const [pendingRemovalItem, setPendingRemovalItem] = useState<LineItem | null>(null);
    const [previousQuantity, setPreviousQuantity] = useState<number | null>(null);

    const quantityUpdateTimers: Record<string, NodeJS.Timeout> = {};

    // ---- Utility to get numeric price ----
    const getItemPrice = (item: LineItem): number => {
        // Try calculated_price → price → sale_price → 0
        const priceRaw =
            item.calculated_price ??
            item.price ??
            item.sale_price ??
            item.list_price ??
            0;

        // Convert string to number if necessary
        const price = typeof priceRaw === "string" ? parseFloat(priceRaw) : priceRaw;

        return isNaN(price) ? 0 : price;
    };


    const allCartItems = cart
        ? [...(cart.line_items.physical_items || []), ...(cart.line_items.digital_items || [])]
        : [];

    const totalPrice = allCartItems.reduce(
        (sum, item) => sum + getItemPrice(item) * item.quantity,
        0
    );


    // ----- Fetch cart -----
    const fetchCart = async () => {
        const cartId = localStorage.getItem("cartId");
        if (!cartId) {
            setError("No cart found");
            setLoading(false);
            return;
        }

        try {
            const res = await fetch(`/api/cart/get?cartId=${cartId}`);
            console.log("Response status:", res.status);
            const text = await res.text();
            console.log("Raw response text:", text);

            const data = text ? JSON.parse(text) : null;
            console.log("Parsed cart data:", data);

            setCart(data?.data || null);
        } catch (err: any) {
            console.error("Error fetching cart:", err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCart();
    }, []);

    // ----- Update item on server -----
    const updateCartOnServer = async (lineItemId: string, quantity: number) => {
        if (!cart) return;

        const allItems = [...(cart.line_items.physical_items || []), ...(cart.line_items.digital_items || [])];
        const item = allItems.find((i) => i.id === lineItemId);
        if (!item) return;

        try {
            const res = await fetch("/api/cart/update", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    cartId: cart.id,
                    lineItemId,
                    quantity,
                    product_id: item.product_id,
                    variant_id: item.variant_id,
                }),
            });

            if (!res.ok) throw new Error("Failed to update item");

            const updatedCart = await res.json();
            setCart(updatedCart.data);
        } catch (err) {
            console.error("UPDATE ITEM ERROR:", err);
        }
    };

    // ----- Update quantity ----- //
    const updateQuantity = (lineItemId: string, quantity: number) => {
        if (!cart) return;

        const allItems = [...(cart.line_items.physical_items || []), ...(cart.line_items.digital_items || [])];
        const item = allItems.find((i) => i.id === lineItemId);
        if (!item) return;

        if (quantity === 0) {
            setPendingRemovalItem(item);
            setPreviousQuantity(item.quantity);
            if (quantityUpdateTimers[lineItemId]) {
                clearTimeout(quantityUpdateTimers[lineItemId]);
                delete quantityUpdateTimers[lineItemId];
            }
            return;
        }

        // Update UI immediately
        setCart((prev) => {
            if (!prev) return prev;

            const updatedItems = allItems.map((i) => (i.id === lineItemId ? { ...i, quantity } : i));

            return {
                ...prev,
                line_items: {
                    physical_items: updatedItems.filter((i) => i.variant_id),
                    digital_items: updatedItems.filter((i) => !i.variant_id),
                },
            };
        });

        // Debounce server update
        if (quantityUpdateTimers[lineItemId]) clearTimeout(quantityUpdateTimers[lineItemId]);
        quantityUpdateTimers[lineItemId] = setTimeout(() => {
            updateCartOnServer(lineItemId, quantity);
            delete quantityUpdateTimers[lineItemId];
        }, 400);
    };

    // ----- Confirm removal ----- //
    const confirmRemoveItem = async () => {
        if (!pendingRemovalItem || !cart) return;

        try {
            const res = await fetch("/api/cart/update", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    cartId: cart.id,
                    lineItemId: pendingRemovalItem.id,
                    quantity: 0,
                    product_id: pendingRemovalItem.product_id,
                    variant_id: pendingRemovalItem.variant_id || undefined,
                }),
            });

            if (!res.ok && res.status !== 204) {
                const text = await res.text();
                console.error("Failed to remove item:", text);
                throw new Error("Failed to remove item from cart");
            }

            setCart((prev) => {
                if (!prev) return prev;

                const physical = prev.line_items.physical_items.filter((i) => i.id !== pendingRemovalItem.id);
                const digital = prev.line_items.digital_items.filter((i) => i.id !== pendingRemovalItem.id);

                if (physical.length === 0 && digital.length === 0) {
                    localStorage.removeItem("cartId");
                    return null;
                }

                return { ...prev, line_items: { physical_items: physical, digital_items: digital } };
            });
        } catch (err) {
            console.error("REMOVE ITEM ERROR:", err);
        } finally {
            setPendingRemovalItem(null);
            setPreviousQuantity(null);
        }
    };

    // ----- Cancel removal ----- //
    const cancelRemoveItem = () => {
        if (!cart || !pendingRemovalItem || previousQuantity === null) return;

        const lineItemId = pendingRemovalItem.id;

        if (quantityUpdateTimers[lineItemId]) {
            clearTimeout(quantityUpdateTimers[lineItemId]);
            delete quantityUpdateTimers[lineItemId];
        }

        setCart((prev) => {
            if (!prev) return prev;

            const allItems = [...prev.line_items.physical_items, ...prev.line_items.digital_items];
            const updatedItems = allItems.map((i) =>
                i.id === lineItemId ? { ...i, quantity: previousQuantity } : i
            );

            return {
                ...prev,
                line_items: {
                    physical_items: updatedItems.filter((i) => i.variant_id),
                    digital_items: updatedItems.filter((i) => !i.variant_id),
                },
            };
        });

        setPendingRemovalItem(null);
        setPreviousQuantity(null);
    };

    // ----- Clear cart -----
    const [confirmClearCart, setConfirmClearCart] = useState(false);
    const handleClearCart = async () => {
        if (!cart) return;

        const allItems = [...cart.line_items.physical_items, ...cart.line_items.digital_items];

        try {
            for (const item of allItems) {
                if (!item.id || !item.product_id) continue;

                const res = await fetch("/api/cart/update", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        cartId: cart.id,
                        lineItemId: item.id,
                        quantity: 0,
                        product_id: item.product_id,
                        variant_id: item.variant_id || undefined,
                    }),
                });

                if (!res.ok && res.status !== 204) {
                    const text = await res.text();
                    console.error("Failed to remove item:", text);
                    throw new Error("Failed to clear cart");
                }
            }

            setCart(null);
            localStorage.removeItem("cartId");
        } catch (err) {
            console.error("Clear cart error:", err);
        }
    };

    if (loading) return <p>Loading cart...</p>;
    if (!cart)
        return (
            <div className="flex flex-col items-center w-full h-screen">
                <p className="w-full text-center my-16 text-xl">Your cart is empty.</p>
                <a href="/products" className="text-center text-lg hover:cursor-pointer hover:border-b">
                    View Products
                </a>
            </div>
        );

    return (
        <div className="flex flex-col p-8">
            {confirmClearCart && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded shadow-lg w-96 text-center">
                        <p className="font-semibold mb-4">
                            Are you sure you want to clear the cart?
                        </p>
                        <p className="text-sm text-gray-600 mb-6">
                            This action cannot be undone.
                        </p>
                        <div className="flex justify-center gap-4">
                            <button
                                className="px-4 py-2 bg-red-600 text-white rounded hover:cursor-pointer"
                                onClick={async () => {
                                    setConfirmClearCart(false);
                                    await handleClearCart();
                                }}
                            >
                                Yes, Clear Cart
                            </button>
                            <button
                                className="px-4 py-2 border rounded hover:cursor-pointer"
                                onClick={() => setConfirmClearCart(false)}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {pendingRemovalItem && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded shadow-lg w-80 text-center">
                        <p className="font-semibold mb-4">
                            Remove "{pendingRemovalItem.name}" from your cart?
                        </p>
                        <div className="flex justify-center gap-4">
                            <button className="px-4 py-2 bg-red-600 text-white rounded hover:cursor-pointer" onClick={confirmRemoveItem}>
                                Yes
                            </button>
                            <button className="px-4 py-2 border rounded hover:cursor-pointer" onClick={cancelRemoveItem}>
                                No
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <h1 className="text-2xl font-bold mb-6">Your Cart</h1>

            {allCartItems.length > 0 && (
                <button
                    className="mb-4 px-4 py-2 border rounded max-w-max hover:cursor-pointer"
                    onClick={() => setConfirmClearCart(true)}
                >
                    Clear Cart
                </button>
            )}

            {allCartItems.length === 0 ? (
                <p className="w-full text-center">Your cart is empty.</p>
            ) : (
                <div className="flex flex-col gap-6">
                    {allCartItems.map(item => {
                        console.log("Rendering item:", item); // <- DEBUG
                        const price = getItemPrice(item);
                        console.log("Price calculated:", price); // <- DEBUG
                        return (
                            <div key={item.id} className="flex items-center justify-between border rounded-lg p-4 shadow-sm">
                                <div className="flex items-center gap-4">
                                    {item.image_url && <img src={item.image_url} alt={item.name} className="w-20 h-20 object-cover rounded" />}
                                    <div>
                                        <a href={item.url || "#"} className="font-semibold hover:underline">{item.name}</a>
                                        <p className="text-gray-600 text-sm">SKU: {item.sku}</p>
                                        <p className="text-gray-800 font-semibold">${price.toFixed(2)}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button className="px-2 py-1 border rounded hover:cursor-pointer" onClick={() => updateQuantity(item.id, item.quantity - 1)}>-</button>
                                    <span>{item.quantity}</span>
                                    <button className="px-2 py-1 border rounded hover:cursor-pointer" onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
                                </div>
                            </div>
                        );
                    })}


                    <div className="text-right text-xl font-bold mt-4">Total: ${totalPrice.toFixed(2)}</div>
                </div>
            )}
        </div>
    );
}
