"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { FaShoppingCart } from "react-icons/fa";
import toProductUrl from "@/app/lib/utils/toProductUrl";
import { useCartContext } from "@/app/lib/cartProvider";

function money(amount: number | null, currency = "USD") {
    if (amount == null) return "—";
    try {
        return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
    } catch {
        return `$${amount.toFixed(2)}`;
    }
}

function useDebouncedCallback(callback: (...args: any[]) => void, delay: number) {
    const timer = useRef<NodeJS.Timeout | null>(null);
    return (...args: any[]) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => callback(...args), delay);
    };
}

export default function CartDropdown() {
    const { cart, cartCount, unitPriceMap, updateQuantity, removeItem, dropdownOpen, setDropdownOpen } = useCartContext();
    const [bump, setBump] = useState(false);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
    const btnRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const prevCartCount = useRef(cartCount);
    const justMounted = useRef(true);

    // bump animation
    useEffect(() => {
        if (cartCount === 0) return;
        setBump(true);
        const t = setTimeout(() => setBump(false), 200);
        return () => clearTimeout(t);
    }, [cartCount]);

    const pathname = usePathname();

    useEffect(() => {
        // skip the very first update after mount; it usually corresponds to
        // the initial fetch which can bump the count when the page is loaded with an existing cart
        if (justMounted.current) {
            justMounted.current = false;
            prevCartCount.current = cartCount;
            return;
        }

        prevCartCount.current = cartCount;
    }, [cartCount, pathname]);

    const items = useMemo(() => {
        if (!cart?.lineItems) return [];
        const physical = Array.isArray(cart.lineItems.physicalItems) ? cart.lineItems.physicalItems : [];
        const digital = Array.isArray(cart.lineItems.digitalItems) ? cart.lineItems.digitalItems : [];
        return [...physical, ...digital];
    }, [cart]);

    const total = useMemo(() => {
        return items.reduce((sum, it) => {
            const id = String(it.entityId);
            const unit = unitPriceMap.current[id] ?? 0;
            return sum + unit * it.quantity;
        }, 0);
    }, [items, unitPriceMap]);

    const debouncedUpdate = useDebouncedCallback(updateQuantity, 200);

    // close on ESC key; outside clicks handled by overlay div below
    useEffect(() => {
        if (!dropdownOpen) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDropdownOpen(false);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("keydown", onKey);
        };
    }, [dropdownOpen]);

    return (
        <div className="relative">
            {/* Cart button */}
            <button
                ref={btnRef}
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="relative z-50 inline-flex items-center gap-2 rounded-full border border-transparent px-4 py-2 text-sm font-semibold uppercase tracking-[0.08em] text-gray-700 transition duration-300 ease-in-out hover:cursor-pointer hover:border-[#1E3A5F]/20 hover:bg-[#1E3A5F]/8 hover:text-[#1E3A5F] md:text-base"
            >
                <span>Cart</span>
                <span className="relative inline-flex items-center justify-center">
                    <FaShoppingCart className="text-[17px]" />
                    {cartCount > 0 && (
                        <span className={`absolute -right-2 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#1E3A5F] px-1 text-[11px] font-bold text-white transition-transform duration-200 ${bump ? "scale-125" : "scale-100"}`}>
                            {cartCount > 99 ? "99+" : cartCount}
                        </span>
                    )}
                </span>
            </button>

            {/* Dropdown */}
            {dropdownOpen && (
                <>
                    {/* overlay catches outside clicks */}
                    <div
                        className="fixed inset-0 z-40"
                        onMouseDown={() => setDropdownOpen(false)}
                    />
                    <div
                        ref={panelRef}
                        onMouseDown={(e) => e.stopPropagation()}
                        className="fixed inset-0 z-50 overflow-auto bg-white
                                   sm:inset-auto sm:absolute sm:mt-3 sm:overflow-hidden sm:shadow-lg
                                   sm:w-[360px] sm:max-w-[calc(100vw-2rem)]
                                   sm:rounded-2xl sm:border sm:border-black/10
                                   sm:left-1/2 sm:-translate-x-1/2
                                   sm:p-0
                                   lg:left-auto lg:translate-x-0 lg:right-0"
                    >
                        <div className="flex items-center justify-between px-4 py-3 border-b border-black/10">
                            <div className="text-sm font-semibold text-gray-900">Cart</div>
                            <button type="button" onClick={() => setDropdownOpen(false)} className="text-gray-500 hover:text-gray-900 text-3xl leading-none hover:cursor-pointer">&times;</button>
                        </div>

                        <div className="max-h-[360px] overflow-auto">
                            {items.length === 0 ? (
                                <div className="p-4 text-sm text-gray-500">Your cart is empty.</div>
                            ) : (
                                <div className="p-3 flex flex-col gap-3">
                                    {items.map((it) => {
                                        const id = String(it.entityId);
                                        const unit = unitPriceMap.current[id] ?? 0;
                                        const productId = it.productEntityId ?? null;
                                        const href = productId ? `${toProductUrl(it.path ?? undefined)}?id=${productId}` : null;

                                        const isPendingDelete = pendingDeleteId === id;

                                        const Row = isPendingDelete ? (
                                            <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                                                <div className="text-sm font-medium text-red-700 ">Remove this item from your cart?</div>
                                                <div className="flex gap-2">
                                                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeItem(id); setPendingDeleteId(null); }} className="px-3 py-1.5 rounded-md bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition hover:cursor-pointer">Remove</button>
                                                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPendingDeleteId(null); }} className="px-3 py-1.5 rounded-md border border-gray-300 text-sm font-semibold hover:bg-gray-100 transition hover:cursor-pointer">Cancel</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3 rounded-xl border border-black/10 bg-white p-3 transition hover:bg-black/[0.03]">
                                                <div className="relative w-14 h-14 rounded-xl bg-gray-50 overflow-hidden border border-black/5">
                                                    {it.imageUrl ? <Image src={it.imageUrl} alt={it.name} fill className="object-contain p-2" sizes="56px" /> : <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">No image</div>}
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <div className="text-sm font-semibold text-gray-900 truncate">{it.name}</div>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); it.quantity > 1 ? debouncedUpdate(id, it.quantity - 1) : setPendingDeleteId(id); }} className="w-6 h-6 rounded-md border border-black/20 text-sm font-semibold flex items-center justify-center hover:bg-black/5 transition hover:cursor-pointer">–</button>
                                                        <div className="text-xs font-medium w-10 text-center border rounded">{it.quantity}</div>
                                                        <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); debouncedUpdate(id, it.quantity + 1); }} className="w-6 h-6 rounded-md border border-black/20 text-sm font-semibold flex items-center justify-center hover:bg-black/5 transition hover:cursor-pointer">+</button>
                                                    </div>
                                                </div>

                                                <div className="text-sm font-semibold text-gray-900">{money(unit, cart?.currencyCode ?? "USD")}</div>
                                            </div>
                                        );

                                        return href ? <Link key={id} href={href}>{Row}</Link> : <div key={id}>{Row}</div>;
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="border-t border-black/10 p-4">
                            <div className="flex items-center justify-between">
                                <span className="text-sm text-gray-600">Total</span>
                                <span className="text-base font-bold text-gray-900">{money(total, cart?.currencyCode ?? "USD")}</span>
                            </div>
                            <div className="mt-3 flex gap-2">
                                <Link href="/cart" className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-black text-white text-sm font-semibold hover:bg-black/90 transition" onClick={() => setDropdownOpen(false)}>View Cart</Link>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}