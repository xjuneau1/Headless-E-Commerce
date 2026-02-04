"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { FaShoppingCart } from "react-icons/fa";
import toProductUrl from "@/app/lib/utils/toProductUrl";

type ApiCartItem = {
    entityId: number;
    quantity: number;
    name: string;
    sku?: string | null;
    path: string | null;
    productEntityId?: number | null;
    variantEntityId?: number | null;
    imageUrl?: string | null;
    extendedSalePrice?: { value: number; currencyCode: string } | null;
    extendedListPrice?: { value: number; currencyCode: string } | null;
};

type ApiCart = {
    entityId: string;
    currencyCode: string;
    lineItems: {
        physicalItems: ApiCartItem[];
        digitalItems: ApiCartItem[];
    };
};

function money(amount: number | null, currency = "USD") {
    if (amount == null) return "—";
    try {
        return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
    } catch {
        return `$${amount.toFixed(2)}`;
    }
}

/**
 * IMPORTANT:
 * Update the key if your cart id is stored under a different name.
 */
function getCartId(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("cartId"); // <-- change if needed
}

async function fetchCartFromApi(cartId: string): Promise<ApiCart | null> {
    const res = await fetch(`/api/cart/get?cartId=${encodeURIComponent(cartId)}`, {
        method: "GET",
        cache: "no-store",
    });
    const json = await res.json();
    if (!res.ok) return null;
    return (json?.cart as ApiCart) ?? null;
}

export default function CartDropdown({ count }: { count: number }) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [cart, setCart] = useState<ApiCart | null>(null);

    const btnRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);

    const items = useMemo(() => {
        const physical = cart?.lineItems?.physicalItems ?? [];
        const digital = cart?.lineItems?.digitalItems ?? [];
        return [...physical, ...digital];
    }, [cart]);

    const total = useMemo(() => {
        if (!cart) return null;
        let sum = 0;
        for (const it of items) {
            const v = it.extendedSalePrice?.value ?? it.extendedListPrice?.value ?? null;
            if (typeof v === "number" && Number.isFinite(v)) sum += v;
        }
        return sum;
    }, [cart, items]);

    // Fetch cart when dropdown opens
    useEffect(() => {
        if (!open) return;

        let cancelled = false;

        async function load() {
            const cartId = getCartId();
            if (!cartId) {
                setCart(null);
                return;
            }

            try {
                setLoading(true);
                const c = await fetchCartFromApi(cartId);
                if (!cancelled) setCart(c);
            } catch {
                if (!cancelled) setCart(null);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        load();
        return () => {
            cancelled = true;
        };
    }, [open, count]);

    // Close on outside click + ESC
    useEffect(() => {
        if (!open) return;

        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };

        const onClick = (e: MouseEvent) => {
            const t = e.target as Node;
            if (panelRef.current?.contains(t)) return;
            if (btnRef.current?.contains(t)) return;
            setOpen(false);
        };

        window.addEventListener("keydown", onKey);
        document.addEventListener("mousedown", onClick);
        return () => {
            window.removeEventListener("keydown", onKey);
            document.removeEventListener("mousedown", onClick);
        };
    }, [open]);

    useEffect(() => {
        const onOpen = () => setOpen(true);
        window.addEventListener("cart:open", onOpen);
        return () => window.removeEventListener("cart:open", onOpen);
    }, []);
    return (
        <div className="relative">
            {/* Cart button */}
            <button
                ref={btnRef}
                type="button"
                onClick={() => setOpen((v) => !v)}
                className={`
                    px-3 py-2 rounded-xl text-md md:text-lg font-semibold transition
                    inline-flex items-center gap-2 hover:cursor-pointer hover:bg-gray-100 transition duration-300 ease-in-out
                    ${count > 0 ? "" : "text-gray-800 hover:bg-black/5 hover:text-black"}
                `}
                aria-haspopup="dialog"
                aria-expanded={open}
            >
                <span>Cart</span>

                <span className="relative inline-flex items-center justify-center">
                    <FaShoppingCart className="text-[18px]" />
                    {count > 0 && (
                        <span
                            className="
                                absolute -top-2 -right-2
                                min-w-[18px] h-[18px]
                                px-1 rounded-full
                                bg-red-600 text-white
                                text-[11px] font-bold
                                flex items-center justify-center
                                leading-none
                            "
                            aria-label={`${count} items in cart`}
                        >
                            {count > 99 ? "99+" : count}
                        </span>
                    )}
                </span>
            </button>

            {/* Dropdown */}
            {open && (
                <>
                    {/* ✅ MOBILE full-screen cart */}
                    <div className="fixed inset-0 z-50 sm:hidden">
                        {/* backdrop */}
                        <button
                            type="button"
                            aria-label="Close cart"
                            onClick={() => setOpen(false)}
                            className="absolute inset-0 bg-black/30"
                        />

                        {/* panel */}
                        <div className="relative h-full w-full bg-white flex flex-col">
                            {/* header */}
                            <div className="flex items-center justify-between px-4 py-3 border-b border-black/10">
                                <div className="text-sm font-semibold text-gray-900">Cart</div>
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    className="text-gray-500 hover:text-gray-900 text-2xl leading-none hover:cursor-pointer"
                                    aria-label="Close cart preview"
                                >
                                    &times;
                                </button>
                            </div>

                            {/* body */}
                            <div className="flex-1 min-h-0 overflow-auto">
                                {loading ? (
                                    <div className="p-4 text-sm text-gray-500">Loading cart…</div>
                                ) : !cart || items.length === 0 ? (
                                    <div className="p-4 text-sm text-gray-500">Your cart is empty.</div>
                                ) : (
                                    <div className="p-3 flex flex-col gap-3">
                                        {items.map((it) => {
                                            const line =
                                                it.extendedSalePrice?.value ?? it.extendedListPrice?.value ?? null;

                                            const productId = it.productEntityId ?? null;

                                            const href =
                                                productId != null
                                                    ? `${toProductUrl(it.path ?? undefined)}?id=${productId}`
                                                    : null;

                                            const Row = (
                                                <div
                                                    className="
                                                        flex items-center gap-3 rounded-xl
                                                        border border-black/10 bg-white p-3
                                                        transition hover:bg-black/[0.03]
                                                    "
                                                >
                                                    <div className="relative w-14 h-14 rounded-xl bg-gray-50 overflow-hidden border border-black/5">
                                                        {it.imageUrl ? (
                                                            <Image
                                                                src={it.imageUrl}
                                                                alt={it.name}
                                                                fill
                                                                className="object-contain p-2"
                                                                sizes="56px"
                                                            />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                                                                No image
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="min-w-0 flex-1">
                                                        <div className="text-sm font-semibold text-gray-900 truncate">
                                                            {it.name}
                                                        </div>
                                                        <div className="text-xs text-gray-500 mt-0.5">Qty: {it.quantity}</div>
                                                    </div>

                                                    <div className="text-sm font-semibold text-gray-900">
                                                        {money(line, cart.currencyCode)}
                                                    </div>
                                                </div>
                                            );

                                            return href ? (
                                                <Link
                                                    key={it.entityId}
                                                    href={href}
                                                    onClick={() => setOpen(false)}
                                                    className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-black/10"
                                                >
                                                    {Row}
                                                </Link>
                                            ) : (
                                                <div key={it.entityId}>{Row}</div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* footer */}
                            <div className="border-t border-black/10 p-4">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-gray-600">Total</span>
                                    <span className="text-base font-bold text-gray-900">
                                        {money(total, cart?.currencyCode ?? "USD")}
                                    </span>
                                </div>

                                <div className="mt-3 flex gap-2">
                                    <Link
                                        href="/cart"
                                        onClick={() => setOpen(false)}
                                        className="
                                            flex-1 inline-flex items-center justify-center
                                            px-4 py-2.5 rounded-xl
                                            bg-black text-white text-sm font-semibold
                                            hover:bg-black/90 transition
                                        "
                                    >
                                        View Cart
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ✅ DESKTOP dropdown (your original behavior) */}
                    <div
                        ref={panelRef}
                        className="
                            hidden sm:block
                            absolute mt-3 z-50 overflow-hidden shadow-lg
                            w-[360px] max-w-[calc(100vw-2rem)]
                            rounded-2xl border border-black/10 bg-white
                            
                            left-42 -translate-x-1/2
                            
                            lg:left-auto lg:translate-x-0 lg:right-0
                        "
                        role="dialog"
                        aria-label="Cart preview"
                    >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-black/10">
                            <div className="text-sm font-semibold text-gray-900">Cart</div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="text-gray-500 hover:text-gray-900 text-xl leading-none hover:cursor-pointer"
                                aria-label="Close cart preview"
                            >
                                &times;
                            </button>
                        </div>

                        <div className="max-h-[360px] overflow-auto">
                            {loading ? (
                                <div className="p-4 text-sm text-gray-500">Loading cart…</div>
                            ) : !cart || items.length === 0 ? (
                                <div className="p-4 text-sm text-gray-500">Your cart is empty.</div>
                            ) : (
                                <div className="p-3 flex flex-col gap-3">
                                    {items.map((it) => {
                                        const line =
                                            it.extendedSalePrice?.value ?? it.extendedListPrice?.value ?? null;

                                        const productId = it.productEntityId ?? null;

                                        const href =
                                            productId != null
                                                ? `${toProductUrl(it.path ?? undefined)}?id=${productId}`
                                                : null;

                                        const Row = (
                                            <div
                                                className="
                                                    flex items-center gap-3 rounded-xl
                                                    border border-black/10 bg-white p-3
                                                    transition hover:bg-black/[0.03]
                                                "
                                            >
                                                <div className="relative w-14 h-14 rounded-xl bg-gray-50 overflow-hidden border border-black/5">
                                                    {it.imageUrl ? (
                                                        <Image
                                                            src={it.imageUrl}
                                                            alt={it.name}
                                                            fill
                                                            className="object-contain p-2"
                                                            sizes="56px"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                                                            No image
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <div className="text-sm font-semibold text-gray-900 truncate">
                                                        {it.name}
                                                    </div>
                                                    <div className="text-xs text-gray-500 mt-0.5">Qty: {it.quantity}</div>
                                                </div>

                                                <div className="text-sm font-semibold text-gray-900">
                                                    {money(line, cart.currencyCode)}
                                                </div>
                                            </div>
                                        );

                                        return href ? (
                                            <Link
                                                key={it.entityId}
                                                href={href}
                                                onClick={() => setOpen(false)}
                                                className="block rounded-xl focus:outline-none focus:ring-2 focus:ring-black/10"
                                            >
                                                {Row}
                                            </Link>
                                        ) : (
                                            <div key={it.entityId}>{Row}</div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="border-t border-black/10 p-4">
                            <div className="flex items-center justify-between">
                                <span className="text-sm text-gray-600">Total</span>
                                <span className="text-base font-bold text-gray-900">
                                    {money(total, cart?.currencyCode ?? "USD")}
                                </span>
                            </div>

                            <div className="mt-3 flex gap-2">
                                <Link
                                    href="/cart"
                                    onClick={() => setOpen(false)}
                                    className="
                                        flex-1 inline-flex items-center justify-center
                                        px-4 py-2.5 rounded-xl
                                        bg-black text-white text-sm font-semibold
                                        hover:bg-black/90 transition
                                    "
                                >
                                    View Cart
                                </Link>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
