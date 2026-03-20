"use client";

import { FaSearch } from "react-icons/fa";

export default function ProductSearchBar({
  value,
  onChange,
  inputId = "product-search",
}: {
  value: string;
  onChange: (nextValue: string) => void;
  inputId?: string;
}) {
  return (
    <div className="w-full px-4 py-4 backdrop-blur-sm sm:px-6 lg:px-8 bg-white/95">
      <div className="mx-auto w-full max-w-7xl">
        <label htmlFor={inputId} className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-[#1E3A5F]/70">
          Search Products
        </label>

        <div className="flex items-center gap-2 rounded-2xl border border-[#1E3A5F]/18 bg-[#F7FAFC] px-4 py-3 shadow-sm">
          <FaSearch className="text-[#1E3A5F]/60" aria-hidden="true" />
          <input
            id={inputId}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Search by product name, brand, or description"
            className="w-full bg-transparent text-sm text-[#1E3A5F] placeholder:text-[#1E3A5F]/45 outline-none"
            autoComplete="off"
          />

          {value.trim().length > 0 && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="rounded-full border border-[#1E3A5F]/18 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3A5F] transition hover:border-[#1E3A5F]/35 hover:bg-[#1E3A5F]/8 hover:cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}