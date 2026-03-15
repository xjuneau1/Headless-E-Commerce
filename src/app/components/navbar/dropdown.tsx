"use client";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { FaBars } from "react-icons/fa";

export default function Dropdown() {
  const [showMenu, setShowMenu] = useState(false);
  const [mounted, setMounted] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleShowMenu = () => {
    setShowMenu(!showMenu);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showMenu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowMenu(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [showMenu]);

  useEffect(() => {
    if (!showMenu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showMenu]);

  return (
    <div className="relative flex items-center justify-end" ref={dropdownRef}>
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={showMenu}
        onClick={handleShowMenu}
        className="inline-flex items-center justify-center rounded-full border border-transparent px-4 py-2 text-sm font-semibold uppercase tracking-[0.08em] text-gray-700 transition duration-300 ease-in-out hover:cursor-pointer hover:border-[#1E3A5F]/20 hover:bg-[#1E3A5F]/8 hover:text-[#1E3A5F]"
      >
        <FaBars className="text-lg" />
      </button>

      {mounted && showMenu && createPortal(
        <div
          className="fixed inset-0 z-[120] bg-[#EEF2F6]"
          style={{ backgroundColor: "#EEF2F6", zIndex: 2147483647 }}
          onClick={() => setShowMenu(false)}
        >
          <div
            className="mx-auto flex h-full w-full max-w-6xl flex-col px-6 py-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-black/10 pb-4">
              <span className="text-sm font-semibold uppercase tracking-[0.2em] text-[#1E3A5F]">
                Menu
              </span>
              <button
                type="button"
                onClick={() => setShowMenu(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1E3A5F]/20 bg-white/80 text-xl text-[#1E3A5F] transition hover:bg-[#1E3A5F]/8"
                aria-label="Close navigation menu"
              >
                &times;
              </button>
            </div>

            <ul className="mt-8 flex flex-1 flex-col gap-4 text-xl font-semibold uppercase tracking-[0.08em] text-gray-800">
              <li>
                <Link
                  onClick={() => setShowMenu(false)}
                  href="/"
                  className="block rounded-2xl border border-[#1E3A5F]/12 bg-white/80 px-5 py-4 transition hover:border-[#1E3A5F]/35 hover:text-[#1E3A5F]"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  onClick={() => setShowMenu(false)}
                  href="/products"
                  className="block rounded-2xl border border-[#1E3A5F]/12 bg-white/80 px-5 py-4 transition hover:border-[#1E3A5F]/35 hover:text-[#1E3A5F]"
                >
                  Products
                </Link>
              </li>
              <li>
                <Link
                  onClick={() => setShowMenu(false)}
                  href="/cart"
                  className="block rounded-2xl border border-[#1E3A5F]/12 bg-white/80 px-5 py-4 transition hover:border-[#1E3A5F]/35 hover:text-[#1E3A5F]"
                >
                  Cart
                </Link>
              </li>
            </ul>

            <div className="pb-2 text-center text-xs uppercase tracking-[0.2em] text-gray-500">
              Atlantic Compressor
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
