"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FaChevronDown, FaEnvelope, FaPhoneAlt } from "react-icons/fa";
import type { CategoryNode } from "@/interfaces/CategoryNode";
import ProductSearchBar from "@/app/components/products/viewer/searchbar";
import SiteLogo from "@/app/components/shared/SiteLogo";
import { siteConfig } from "@/app/lib/siteConfig";
import CartDropdown from "./cartdropdown";
import Dropdown from "./dropdown";

function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex h-10 items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-white transition duration-300 ease-in-out hover:border-white/30 hover:bg-white/10 sm:text-xs md:text-sm"
    >
      {children}
    </Link>
  );
}

function ContactLink({
  href,
  icon,
  children,
  className = "",
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[10px] font-semibold text-white/85 transition hover:text-[#D7E8F8] sm:text-[11px] ${className}`}
    >
      <span className="text-[#8FB2D9]">{icon}</span>
      <span>{children}</span>
    </a>
  );
}

function isShopAllCategory(name: string) {
  return name.trim().toLowerCase() === "shop all";
}

function collectBranchIds(category: CategoryNode): number[] {
  const ids = new Set<number>();

  const visit = (node: CategoryNode) => {
    if (typeof node?.entityId === "number") ids.add(node.entityId);
    for (const child of node.children ?? []) visit(child);
  };

  visit(category);
  return Array.from(ids);
}

function flattenSubcategories(
  nodes: CategoryNode[] = [],
  depth = 0
): Array<{ entityId: number; name: string; depth: number }> {
  return nodes.flatMap((node) => [
    { entityId: node.entityId, name: node.name, depth },
    ...flattenSubcategories(node.children ?? [], depth + 1),
  ]);
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const categoryNavRef = useRef<HTMLDivElement>(null);
  const categoryListRef = useRef<HTMLDivElement>(null);
  const categoryItemRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [openCategoryId, setOpenCategoryId] = useState<number | null>(null);
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [subcategoryOffset, setSubcategoryOffset] = useState(0);

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");

    const rawCategoryId = searchParams.get("categoryId");
    const parsedCategoryId = rawCategoryId ? Number(rawCategoryId) : Number.NaN;
    setActiveCategoryId(Number.isFinite(parsedCategoryId) ? parsedCategoryId : null);
  }, [pathname, searchParams]);

  useEffect(() => {
    let cancelled = false;

    const loadCategories = async () => {
      try {
        const res = await fetch("/api/categories", { cache: "no-store" });
        if (!res.ok) throw new Error(`Failed to fetch categories (${res.status})`);

        const data = await res.json();
        if (!cancelled) {
          setCategories(Array.isArray(data?.categories) ? data.categories : []);
        }
      } catch (error) {
        console.error("Failed to load navbar categories:", error);
        if (!cancelled) setCategories([]);
      }
    };

    loadCategories();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setOpenCategoryId(null);
  }, [pathname, searchParams]);

  useEffect(() => {
    if (openCategoryId == null) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (categoryNavRef.current?.contains(target)) return;
      setOpenCategoryId(null);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenCategoryId(null);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [openCategoryId]);

  const topCategories = useMemo(
    () => categories.filter((category) => !isShopAllCategory(String(category.name ?? ""))),
    [categories]
  );

  const openCategory = useMemo(
    () => topCategories.find((category) => category.entityId === openCategoryId) ?? null,
    [topCategories, openCategoryId]
  );

  const openCategoryChildren = useMemo(
    () => flattenSubcategories(openCategory?.children ?? []),
    [openCategory]
  );

  useEffect(() => {
    if (openCategoryId == null) {
      setSubcategoryOffset(0);
      return;
    }

    const updateOffset = () => {
      const list = categoryListRef.current;
      const item = categoryItemRefs.current[openCategoryId];

      if (!list || !item) {
        setSubcategoryOffset(0);
        return;
      }

      setSubcategoryOffset(Math.max(0, item.offsetLeft - list.scrollLeft));
    };

    updateOffset();

    const list = categoryListRef.current;
    list?.addEventListener("scroll", updateOffset, { passive: true });
    window.addEventListener("resize", updateOffset);

    return () => {
      list?.removeEventListener("scroll", updateOffset);
      window.removeEventListener("resize", updateOffset);
    };
  }, [openCategoryId, topCategories]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmed = query.trim();
    const nextUrl = trimmed
      ? `/products?q=${encodeURIComponent(trimmed)}`
      : "/products";

    router.push(nextUrl);
  };

  const handleCategorySelect = (category: CategoryNode) => {
    setOpenCategoryId(null);
    router.push(`/products?categoryId=${encodeURIComponent(String(category.entityId))}`);
  };

  const allProductsActive = pathname === "/products" && activeCategoryId == null;

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[var(--theme-nav)] text-white backdrop-blur-xl">
        <div className="w-full px-4 py-3 sm:py-4 lg:px-6">
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:gap-3 md:grid md:grid-cols-[180px_minmax(0,1fr)_auto] md:items-center md:gap-5 lg:grid-cols-[190px_minmax(0,1fr)_auto] lg:gap-6">
            <Link href="/" className="flex shrink-0 items-center md:justify-self-start">
              <SiteLogo
                variant="light"
                width={300}
                height={300}
                priority
                className="h-auto w-full max-w-[140px] object-contain sm:max-w-[155px] md:max-w-[170px] lg:max-w-[250px]"
              />
            </Link>

            <div className="ml-auto flex items-center gap-2 md:hidden">
              <CartDropdown />
              <Dropdown />
            </div>

            <form
              onSubmit={handleSubmit}
              role="search"
              className="order-3 w-full md:order-none md:px-4 lg:px-8"
            >
              <ProductSearchBar
                value={query}
                onChange={setQuery}
                inputId="navbar-search"
                placeholder="Search products..."
                className="flex min-h-[44px] w-full items-center gap-2 rounded-full border border-[var(--theme-primary)]/15 bg-[var(--theme-surface)] px-3 py-1.5 shadow-sm md:min-h-[46px] md:px-4"
                inputClassName="w-full min-w-0 bg-transparent py-2 text-sm text-[var(--theme-primary)] placeholder:text-[var(--theme-primary)]/45 outline-none"
                endAdornment={
                  <button
                    type="submit"
                    className="rounded-full bg-[var(--theme-primary)] px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-white transition hover:bg-[var(--theme-primary-dark)] sm:px-4 sm:text-xs"
                  >
                    Search
                  </button>
                }
              />
            </form>

            <div className="order-4 flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center md:hidden">
              <ContactLink href={siteConfig.company.phoneHref} icon={<FaPhoneAlt className="text-[10px]" />}>
                {siteConfig.company.phoneDisplay}
              </ContactLink>
              <ContactLink href={`mailto:${siteConfig.company.email}`} icon={<FaEnvelope className="text-[10px]" />}>
                {siteConfig.company.email}
              </ContactLink>
            </div>

            <div className="hidden shrink-0 md:justify-self-end md:flex md:flex-col md:items-end md:gap-1.5 lg:gap-2">
              <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                <ContactLink href={siteConfig.company.phoneHref} icon={<FaPhoneAlt className="text-[10px]" />}>
                  {siteConfig.company.phoneDisplay}
                </ContactLink>
                <ContactLink href={`mailto:${siteConfig.company.email}`} icon={<FaEnvelope className="text-[10px]" />}>
                  {siteConfig.company.email}
                </ContactLink>
              </div>

              <div className="flex items-center gap-2 lg:gap-3">
                <NavLink href="/products">Products</NavLink>
                <CartDropdown />
              </div>
            </div>
          </div>
        </div>
      </header>

      <div ref={categoryNavRef} className="relative border-b border-white/10 bg-[var(--theme-nav)] text-white">
        <div className="w-full px-4 py-2.5 lg:px-6">
          <div className="grid gap-2 md:grid-cols-[auto_minmax(0,1fr)] md:items-start md:gap-x-3">
            <span className="pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70 md:whitespace-nowrap">
              Shop by category
            </span>

            <div className="min-w-0">
              <div ref={categoryListRef} className="flex gap-2 overflow-x-auto pb-1">
                <Link
                  href="/products"
                  className={`inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-[11px] font-medium transition ${
                    allProductsActive
                      ? "border-[#D7E8F8]/80 bg-[#D7E8F8] text-[#08111C]"
                      : "border-white/15 bg-white/5 text-white/90 hover:border-white/30 hover:bg-white/10"
                  }`}
                >
                  All Products
                </Link>

                {topCategories.map((category) => {
                  const hasChildren = Array.isArray(category.children) && category.children.length > 0;
                  const isOpen = openCategoryId === category.entityId;
                  const isActive = activeCategoryId != null && collectBranchIds(category).includes(activeCategoryId);

                  return (
                    <div
                      key={category.entityId}
                      ref={(node) => {
                        categoryItemRefs.current[category.entityId] = node;
                      }}
                      className="relative shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (hasChildren) {
                            setOpenCategoryId((prev) => (prev === category.entityId ? null : category.entityId));
                            return;
                          }

                          handleCategorySelect(category);
                        }}
                        className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[11px] font-medium transition hover:cursor-pointer ${
                          isActive
                            ? "border-[#D7E8F8]/80 bg-[#D7E8F8] text-[#08111C]"
                            : "border-white/15 bg-white/5 text-white/90 hover:border-white/30 hover:bg-white/10"
                        }`}
                      >
                        <span className="max-w-[150px] truncate">{category.name}</span>
                        {hasChildren ? (
                          <FaChevronDown className={`text-[10px] transition ${isOpen ? "rotate-180" : "rotate-0"}`} />
                        ) : null}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {openCategory && openCategoryChildren.length > 0 ? (
          <div className="absolute left-0 right-0 top-full z-[95]">
            <div className="w-full">
              <div className="grid md:grid-cols-[auto_minmax(0,1fr)] md:items-start ">
                <div className="hidden md:block" />
                <div className=" bg-[#08111C]/90 shadow-xl backdrop-blur-sm">
                  <div
                    className="flex flex-wrap items-center gap-2 px-3 py-3 md:px-4"
                    style={{ paddingLeft: `${subcategoryOffset}px` }}
                  >
                    {openCategoryChildren.map((child) => {
                      const childIsActive = activeCategoryId === child.entityId;

                      return (
                        <button
                          key={child.entityId}
                          type="button"
                          onClick={() => handleCategorySelect({ entityId: child.entityId, name: child.name })}
                          className={`inline-flex h-8 items-center rounded-full border px-3 text-[11px] font-medium transition hover:cursor-pointer ${
                            childIsActive
                              ? "border-[#D7E8F8]/80 bg-[#D7E8F8] text-[#08111C]"
                              : "border-white/15 bg-white/5 text-white/90 hover:border-white/30 hover:bg-white/10"
                          }`}
                          style={{ marginLeft: child.depth > 0 ? `${Math.min(child.depth, 2) * 6}px` : undefined }}
                        >
                          {child.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
