"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createPortal } from "react-dom";
import { FaShoppingCart, FaTrashAlt } from "react-icons/fa";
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

function getVariantDetails(item: any) {
    const productId = item?.productEntityId ?? null;
    const variantId = item?.variantEntityId ?? 0;
    const key = productId ? `${productId}:${variantId}` : null;

    const storedLabel =
        typeof window !== "undefined" && key
            ? localStorage.getItem(`variantLabel:${key}`) || ""
            : "";

    const serverVariantLabel = Array.isArray(item?.selectedOptions)
        ? item.selectedOptions
            .map((opt: any) => {
                const name = String(opt?.name ?? "").trim();
                const value = String(opt?.value ?? "").trim();
                if (!name && !value) return null;
                if (name && value) return `${name}: ${value}`;
                return name || value;
            })
            .filter(Boolean)
            .join(" / ")
        : "";

    const label = serverVariantLabel || storedLabel;
    if (!label) return [] as string[];

    return label
        .split(" / ")
        .map((part: string) => part.trim())
        .filter(Boolean);
}

function normalizeImageUrl(raw: string | null): string | null {
    if (!raw) return null;

    const value = String(raw).trim();
    if (!value) return null;

    if (value.startsWith("//")) {
        return `https:${value}`;
    }

    try {
        const parsed = new URL(value);

        
        if ((parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") && typeof window !== "undefined") {
            const current = new URL(window.location.origin);
            parsed.protocol = current.protocol;
            parsed.hostname = current.hostname;
            parsed.port = current.port;
        }

        return parsed.toString();
    } catch {
        return value;
    }
}

export default function CartDropdown() {
    const { cart, cartCount, unitPriceMap, updateQuantity, removeItem, dropdownOpen, setDropdownOpen } = useCartContext();
    const [mounted, setMounted] = useState(false);
    const [bump, setBump] = useState(false);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
    const btnRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const prevCartCount = useRef(cartCount);
    const justMounted = useRef(true);

    
    useEffect(() => {
        if (cartCount === 0) return;
        setBump(true);
        const t = setTimeout(() => setBump(false), 200);
        return () => clearTimeout(t);
    }, [cartCount]);

    const pathname = usePathname();

    useEffect(() => {
        
        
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
    const itemCountText = items.length === 1 ? "1 item" : `${items.length} items`;

    
    useEffect(() => {
        if (!dropdownOpen) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDropdownOpen(false);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("keydown", onKey);
        };
    }, [dropdownOpen]);

    
    useEffect(() => {
        if (!dropdownOpen) return;
        if (typeof window === "undefined") return;
        if (!window.matchMedia("(min-width: 640px)").matches) return;

        const onDocumentMouseDown = (e: MouseEvent) => {
            const target = e.target as Element | null;
            if (!target) return;

            if (target.closest("[data-cartdropdown-button='true']")) return;
            if (target.closest("[data-cartdropdown-panel='true']")) return;

            setDropdownOpen(false);
        };

        document.addEventListener("mousedown", onDocumentMouseDown);
        return () => document.removeEventListener("mousedown", onDocumentMouseDown);
    }, [dropdownOpen, setDropdownOpen]);

    useEffect(() => {
        setMounted(true);
    }, []);

    const cartItemsMarkup = (
        <>
            {items.length === 0 ? (
                <div className="p-4 sm:p-5">
                    <div className="border border-[#1E3A5F]/10 bg-[linear-gradient(180deg,#FFFFFF_0%,#F7FAFD_100%)] px-5 py-8 text-center shadow-[0_12px_28px_rgba(30,58,95,0.08)]">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#35597E]">
                            Cart summary
                        </p>
                        <p className="mt-2 text-base font-semibold text-[#1E3A5F]">
                            Your cart is empty.
                        </p>
                        <p className="mt-1 text-sm text-gray-500">
                            Add products to review pricing and quantities here.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="flex flex-col gap-3 p-3 sm:gap-4 sm:p-4">
                    {items.map((it) => {
                        const id = String(it.entityId);
                        const unit = unitPriceMap.current[id] ?? 0;
                        const productId = it.productEntityId ?? null;
                        const href = productId ? `${toProductUrl(it.path ?? undefined)}?id=${productId}` : null;
                        const rawImageUrl =
                            it.imageUrl ??
                            (it as any)?.image_url ??
                            (it as any)?.image?.url ??
                            null;
                        const imageUrl = normalizeImageUrl(rawImageUrl);
                        const variantDetails = getVariantDetails(it);

                        const isPendingDelete = pendingDeleteId === id;

                        const Row = isPendingDelete ? (
                            <div className="flex flex-col gap-3 border border-red-200 bg-[linear-gradient(180deg,#FFF7F7_0%,#FFF0F0_100%)] p-4 shadow-sm">
                                <div className="text-sm font-semibold text-red-700">Remove this item from your cart?</div>
                                <div className="flex gap-2">
                                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeItem(id); setPendingDeleteId(null); }} className="rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white transition hover:cursor-pointer hover:bg-red-700">Remove</button>
                                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPendingDeleteId(null); }} className="rounded-md border border-[#1E3A5F]/15 bg-white px-3 py-2 text-sm font-semibold text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F7FA]">Cancel</button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex min-h-[132px] flex-col border border-[#1E3A5F]/10 bg-[linear-gradient(180deg,#FFFFFF_0%,#F9FBFD_100%)] p-4 shadow-[0_10px_24px_rgba(30,58,95,0.07)] transition hover:border-[#1E3A5F]/20 hover:shadow-[0_16px_30px_rgba(30,58,95,0.1)] sm:min-h-[116px] sm:p-3.5">
                                <div className="flex items-start gap-4 sm:gap-3">
                                    <div className="relative h-20 w-20 shrink-0 self-center overflow-hidden border border-[#1E3A5F]/8 bg-[#F4F7FA] sm:h-16 sm:w-16">
                                        {imageUrl ? <Image src={imageUrl} alt={it.name} fill unoptimized className="object-contain p-2" sizes="56px" /> : <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">No image</div>}
                                    </div>

                                    <div className="min-w-0 flex-1 flex flex-col">
                                        <div className="line-clamp-2 break-words text-sm font-semibold leading-snug text-[#1E3A5F] sm:text-[15px]">{it.name}</div>
                                        {variantDetails.length > 0 && (
                                            <div className="mt-1 w-full text-xs leading-tight text-[#35597E] sm:text-[11px]">
                                                {variantDetails.map((detail: string, idx: number) => (
                                                    <div key={`${id}-variant-${idx}`} className="line-clamp-2">{detail}</div>
                                                ))}
                                            </div>
                                        )}
                                        <div className="mt-3 flex items-center gap-2 self-end">
                                            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); it.quantity > 1 ? debouncedUpdate(id, it.quantity - 1) : setPendingDeleteId(id); }} className="flex h-8 w-8 items-center justify-center rounded-md border border-[#1E3A5F]/20 bg-white text-base font-semibold text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F7FA] sm:h-7 sm:w-7 sm:text-sm">–</button>
                                            <div className="w-12 rounded-md border border-[#1E3A5F]/12 bg-[#F8FAFD] px-1 py-1 text-center text-sm font-semibold text-[#0E2A47] sm:w-10 sm:text-xs">{it.quantity}</div>
                                            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); debouncedUpdate(id, it.quantity + 1); }} className="flex h-8 w-8 items-center justify-center rounded-md border border-[#1E3A5F]/20 bg-white text-base font-semibold text-[#1E3A5F] transition hover:cursor-pointer hover:bg-[#F4F7FA] sm:h-7 sm:w-7 sm:text-sm">+</button>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-3 flex items-center justify-between border-t border-[#1E3A5F]/10 pt-3">
                                    <div>
                                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#35597E]">Unit price</div>
                                        <div className="text-base font-bold text-[#0E2A47] sm:text-sm">{money(unit, cart?.currencyCode ?? "USD")}</div>
                                    </div>
                                    <button
                                        type="button"
                                        title="Remove item"
                                        aria-label={`Remove ${it.name} from cart`}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            removeItem(id);
                                            setPendingDeleteId(null);
                                        }}
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-red-200 bg-white text-red-600 transition hover:cursor-pointer hover:bg-red-50 sm:h-8 sm:w-8"
                                    >
                                        <FaTrashAlt className="text-sm text-red-600 sm:text-xs" />
                                    </button>
                                </div>
                            </div>
                        );

                        return href ? (
                            <Link key={id} href={href} onClick={() => setDropdownOpen(false)}>
                                {Row}
                            </Link>
                        ) : (
                            <div key={id}>{Row}</div>
                        );
                    })}
                </div>
            )}
        </>
    );

    return (
        <div className="relative">
            <button
                ref={btnRef}
                data-cartdropdown-button="true"
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="relative z-50 inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold uppercase tracking-[0.08em] text-white transition duration-300 ease-in-out hover:cursor-pointer hover:border-white/30 hover:bg-white/10 md:text-base"
            >
                <span>Cart</span>
                <span className="relative inline-flex items-center justify-center">
                    <FaShoppingCart className="text-[17px]" />
                    {cartCount > 0 && (
                        <span className={`absolute -right-2 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#8FB2D9] px-1 text-[11px] font-bold text-[#0E2A47] shadow-sm transition-transform duration-200 ${bump ? "scale-125" : "scale-100"}`}>
                            {cartCount > 99 ? "99+" : cartCount}
                        </span>
                    )}
                </span>
            </button>

            {dropdownOpen && (
                <>
                    {mounted && createPortal(
                        <div
                            className="fixed inset-0 z-[2147483647] bg-[linear-gradient(180deg,#F8FAFD_0%,#EEF3F8_100%)] sm:hidden"
                            style={{ zIndex: 2147483647 }}
                            onMouseDown={() => setDropdownOpen(false)}
                        >
                            <div
                                className="flex h-full min-h-0 flex-col"
                                onMouseDown={(e) => e.stopPropagation()}
                            >
                                <div className="border-b border-[#1E3A5F]/10 bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] px-4 py-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#35597E]">
                                                <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
                                                Cart summary
                                            </div>
                                            <div className="mt-1 text-lg font-bold text-[#1E3A5F]">Your cart</div>
                                            <div className="text-sm text-[#35597E]">{itemCountText}</div>
                                        </div>
                                        <button type="button" onClick={() => setDropdownOpen(false)} className="text-3xl leading-none text-gray-500 transition hover:cursor-pointer hover:text-[#1E3A5F]">&times;</button>
                                    </div>
                                </div>

                                <div className="min-h-0 flex-1 overflow-auto">
                                    {cartItemsMarkup}
                                </div>

                                <div className="border-t border-[#1E3A5F]/10 bg-white/90 p-4 backdrop-blur-sm">
                                    <div className="border border-[#1E3A5F]/10 bg-[linear-gradient(180deg,#FFFFFF_0%,#F7FAFD_100%)] p-4 shadow-sm">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-[#35597E]">Total</span>
                                            <span className="text-lg font-bold text-[#0E2A47]">{money(total, cart?.currencyCode ?? "USD")}</span>
                                        </div>
                                        <div className="mt-3 flex gap-2">
                                            <Link href="/cart" className="inline-flex flex-1 items-center justify-center rounded-md border border-[#1E3A5F] bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#162E4B]" onClick={() => setDropdownOpen(false)}>View Cart</Link>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>,
                        document.body
                    )}

                    <div
                        ref={panelRef}
                        data-cartdropdown-panel="true"
                        onMouseDown={(e) => e.stopPropagation()}
                        className="hidden sm:block sm:inset-auto sm:absolute sm:z-[120] sm:mt-3 sm:overflow-hidden sm:bg-[linear-gradient(180deg,#F8FAFD_0%,#EEF3F8_100%)] sm:shadow-[0_18px_50px_rgba(30,58,95,0.18)]
                                   sm:w-[420px] md:w-[440px] lg:w-[460px] sm:max-w-[calc(100vw-1rem)]
                                   sm:border sm:border-[#1E3A5F]/12
                                   sm:right-2 sm:left-auto sm:translate-x-0
                                   md:right-0
                                   sm:p-0"
                    >
                        <div className="border-b border-[#1E3A5F]/10 bg-linear-to-r from-[#F4F6F8] to-[#E9EDF2] px-4 py-3">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#35597E]">
                                        <span className="h-2 w-2 rounded-full bg-[#8FB2D9]" />
                                        Cart summary
                                    </div>
                                    <div className="mt-1 text-lg font-bold text-[#1E3A5F]">Your cart</div>
                                    <div className="text-sm text-[#35597E]">{itemCountText}</div>
                                </div>
                                <button type="button" onClick={() => setDropdownOpen(false)} className="text-3xl leading-none text-gray-500 transition hover:cursor-pointer hover:text-[#1E3A5F]">&times;</button>
                            </div>
                        </div>

                        <div className="max-h-[520px] overflow-auto">
                            {cartItemsMarkup}
                        </div>

                        <div className="border-t border-[#1E3A5F]/10 bg-white/90 p-4 backdrop-blur-sm">
                            <div className="border border-[#1E3A5F]/10 bg-[linear-gradient(180deg,#FFFFFF_0%,#F7FAFD_100%)] p-4 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-[#35597E]">Total</span>
                                    <span className="text-lg font-bold text-[#0E2A47]">{money(total, cart?.currencyCode ?? "USD")}</span>
                                </div>
                                <div className="mt-3 flex gap-2">
                                    <Link href="/cart" className="inline-flex flex-1 items-center justify-center rounded-md border border-[#1E3A5F] bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#162E4B]" onClick={() => setDropdownOpen(false)}>View Cart</Link>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
