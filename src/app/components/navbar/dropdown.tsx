"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FaBars } from "react-icons/fa";

const MENU_FADE_MS = 300;

export default function Dropdown() {
  const [showMenu, setShowMenu] = useState(false);
  const [renderMenu, setRenderMenu] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [panelTop, setPanelTop] = useState(88);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const syncMenuPosition = () => {
    const rect = dropdownRef.current?.getBoundingClientRect();
    setPanelTop(rect ? Math.round(rect.bottom + 12) : 90);
  };

  const openMenu = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    syncMenuPosition();
    setRenderMenu(true);

    requestAnimationFrame(() => {
      setShowMenu(true);
    });
  };

  const closeMenu = () => {
    setShowMenu(false);

    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }

    closeTimerRef.current = setTimeout(() => {
      setRenderMenu(false);
      closeTimerRef.current = null;
    }, MENU_FADE_MS);
  };

  const handleShowMenu = () => {
    if (showMenu) {
      closeMenu();
      return;
    }

    openMenu();
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showMenu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [showMenu]);

  useEffect(() => {
    if (!renderMenu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    syncMenuPosition();

    window.addEventListener("resize", syncMenuPosition);
    window.addEventListener("scroll", syncMenuPosition, true);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("resize", syncMenuPosition);
      window.removeEventListener("scroll", syncMenuPosition, true);
    };
  }, [renderMenu]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="relative flex items-center justify-start" ref={dropdownRef}>
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={showMenu}
        onClick={handleShowMenu}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white shadow-sm transition duration-300 ease-in-out hover:cursor-pointer hover:border-white/30 hover:bg-white/10"
      >
        <FaBars className="text-lg" />
      </button>

      {mounted && renderMenu && createPortal(
        <>
          <div
            className={`fixed inset-0 z-[120] bg-[#08111C]/45 transition-opacity duration-200 ${showMenu ? "opacity-100" : "opacity-0"}`}
            style={{ zIndex: 2147483647 }}
            onClick={closeMenu}
          />

          <div
            className={`fixed inset-x-0 bottom-0 z-[121] transition-all duration-300 ${showMenu ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"}`}
            style={{ top: `${panelTop}px`, zIndex: 2147483647 }}
          >
            <div
              className="h-full w-full border-t border-white/10 bg-[#08111C]/95 text-white shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex h-full flex-col justify-between px-4 py-3 sm:px-5 md:px-6">

                <ul className="mt-4 flex flex-1 flex-col gap-2 text-white">
                  <li>
                    <Link
                      onClick={closeMenu}
                      href="/"
                      className="group flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10"
                    >
                      <div>
                        <div className="text-sm font-semibold uppercase tracking-[0.08em] sm:text-base">Home</div>
                        <div className="mt-0.5 text-xs font-medium normal-case tracking-normal text-white/65 sm:text-sm">Back to the main storefront</div>
                      </div>
                      <span className="text-sm font-semibold text-[#D7E8F8] transition group-hover:translate-x-1">→</span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      onClick={closeMenu}
                      href="/products"
                      className="group flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10"
                    >
                      <div>
                        <div className="text-sm font-semibold uppercase tracking-[0.08em] sm:text-base">Products</div>
                        <div className="mt-0.5 text-xs font-medium normal-case tracking-normal text-white/65 sm:text-sm">Explore compressors, dryers, and more</div>
                      </div>
                      <span className="text-sm font-semibold text-[#D7E8F8] transition group-hover:translate-x-1">→</span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      onClick={closeMenu}
                      href="/cart"
                      className="group flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10"
                    >
                      <div>
                        <div className="text-sm font-semibold uppercase tracking-[0.08em] sm:text-base">Cart</div>
                        <div className="mt-0.5 text-xs font-medium normal-case tracking-normal text-white/65 sm:text-sm">Review items and continue to checkout</div>
                      </div>
                      <span className="text-sm font-semibold text-[#D7E8F8] transition group-hover:translate-x-1">→</span>
                    </Link>
                  </li>
                </ul>

                <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 sm:p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C6DAEF]">
                    Need help fast?
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-white/70 sm:text-sm">
                    Speak with Atlantic Compressor for product help and personalized pricing.
                  </p>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <a
                      href="tel:4078451927"
                      className="block rounded-xl border border-white/10 bg-[#0E1B2A] px-3 py-2.5 text-sm transition hover:border-white/25 hover:bg-[#122338]"
                    >
                      <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#C6DAEF]">Phone</div>
                      <div className="mt-1 text-sm font-semibold text-white">407-845-1927</div>
                    </a>

                    <a
                      href="mailto:sales@atlanticcompressor.com"
                      className="block rounded-xl border border-white/10 bg-[#0E1B2A] px-3 py-2.5 text-sm transition hover:border-white/25 hover:bg-[#122338]"
                    >
                      <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#C6DAEF]">Email</div>
                      <div className="mt-1 break-all text-sm font-semibold text-white">sales@atlanticcompressor.com</div>
                    </a>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-center opacity-90">
                  <Image
                    src="/images/AC_logo_nobg_invert.png"
                    alt="Atlantic Compressor logo"
                    width={120}
                    height={120}
                  />
                </div>
              </div>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}
