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
  const dropdownRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openMenu = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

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
    return () => {
      document.body.style.overflow = prev;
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
        className="inline-flex items-center justify-center rounded-full border border-transparent px-4 py-2 text-sm font-semibold uppercase tracking-[0.08em] text-gray-700 transition duration-300 ease-in-out hover:cursor-pointer hover:border-[#1E3A5F]/20 hover:bg-[#1E3A5F]/8 hover:text-[#1E3A5F]"
      >
        <FaBars className="text-lg" />
      </button>

      {mounted && renderMenu && createPortal(
        <div
          className={`fixed inset-0 z-[120] bg-[#EEF2F6] transition-opacity duration-200 ${showMenu ? "opacity-100" : "opacity-0"}`}
          style={{ backgroundColor: "#EEF2F6", zIndex: 2147483647 }}
          onClick={closeMenu}
        >
          <div
            className={`mx-auto flex h-full w-full max-w-6xl flex-col px-6 py-5 transition-all duration-200 ${showMenu ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <span className="text-sm font-semibold uppercase tracking-[0.2em] text-[#1E3A5F]">
                Menu
              </span>
              <button
                type="button"
                onClick={closeMenu}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1E3A5F]/20 bg-white/80 text-xl text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8"
                aria-label="Close navigation menu"
              >
                &times;
              </button>
            </div>

            <ul className="mt-8 flex flex-1 flex-col gap-4 text-xl font-semibold uppercase tracking-[0.08em] text-gray-800">
              <li>
                <Link
                  onClick={closeMenu}
                  href="/"
                  className="block rounded-2xl border border-[#1E3A5F]/12 bg-white/80 px-5 py-4 transition hover:border-[#1E3A5F]/35 hover:text-[#1E3A5F]"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  onClick={closeMenu}
                  href="/products"
                  className="block rounded-2xl border border-[#1E3A5F]/12 bg-white/80 px-5 py-4 transition hover:border-[#1E3A5F]/35 hover:text-[#1E3A5F]"
                >
                  Products
                </Link>
              </li>
              <li>
                <Link
                  onClick={closeMenu}
                  href="/cart"
                  className="block rounded-2xl border border-[#1E3A5F]/12 bg-white/80 px-5 py-4 transition hover:border-[#1E3A5F]/35 hover:text-[#1E3A5F]"
                >
                  Cart
                </Link>
              </li>
            </ul>

            <div className="flex items-center justify-center">
              <Image
                src="/images/AC_logo_nobg_0.png"
                alt="Atlantic Compressor logo"
                width={300}
                height={300}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
