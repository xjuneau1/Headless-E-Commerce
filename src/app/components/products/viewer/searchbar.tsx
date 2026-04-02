"use client";

import { FaSearch } from "react-icons/fa";

export default function ProductSearchBar({
  value,
  onChange,
  inputId = "product-search",
  placeholder = "Search by name, brand, description, or options",
  className,
  inputClassName,
  endAdornment,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  inputId?: string;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  endAdornment?: React.ReactNode;
}) {
  const rootClassName =
    className ??
    "flex min-h-[50px] w-full items-center gap-2 rounded-md border border-[#1E3A5F]/18 bg-[#F7FAFC] px-4 py-3 shadow-sm";

  const resolvedInputClassName =
    inputClassName ??
    "w-full min-w-0 bg-transparent text-sm text-[#1E3A5F] placeholder:text-[#1E3A5F]/45 outline-none";

  return (
    <div className={rootClassName}>
      <FaSearch className="shrink-0 text-[#1E3A5F]/60" aria-hidden="true" />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={resolvedInputClassName}
        aria-label={placeholder}
        autoComplete="off"
      />
      {endAdornment ? <div className="shrink-0">{endAdornment}</div> : null}
    </div>
  );
}