"use client";

import { useState, useEffect, useRef, useCallback, useMemo, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams, useRouter } from "next/navigation";
import {
  IconHeart,
  IconBag,
  IconSearch,
  IconChevronRight,
  IconChevronLeft,
  IconChevronDown,
  IconFilter,
  IconEye,
  IconCheck,
  IconX,
  IconArrowRight,
} from "./icons";
import { CategoryGlyph } from "./CategoryRail";
import type { Product, Category, SubCategory } from "./productData";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { getMediaUrl, getProductsPage } from "@/lib/api";

import ProductCardSkeleton from "./skeletons/ProductCardSkeleton";

type ShopCatalogProps = {
  initialProducts: Product[];
  initialCount: number;
  initialHasMore: boolean;
  initialCategories: Category[];
  initialSeed?: string;
  initialSort?: string;
  forcedCategory?: string;
  forcedSubcategory?: string;
  customH1?: string;
  introText?: string;
  isCategoryArchive?: boolean;
  basePath?: string;
  currentPage?: number;
  pageSize?: number;
};

function ShopCatalogContent({
  initialProducts,
  initialCount,
  initialHasMore,
  initialCategories,
  initialSeed,
  initialSort,
  forcedCategory,
  forcedSubcategory,
  customH1,
  introText,
  isCategoryArchive,
  basePath,
  currentPage: propCurrentPage,
  pageSize: propPageSize,
}: ShopCatalogProps) {
  const searchParams = useSearchParams();
  const { addToCart } = useCart();
  const router = useRouter();
  const { openLoginModal } = useAuth();
  const isCategory = isCategoryArchive ?? Boolean(basePath?.startsWith("/category"));

  const [seed] = useState<string>(() => initialSeed || Math.random().toString(36).substring(2, 10));

  // URL Query parameter states (forced props take precedence on dedicated clean routes)
  const paramCategory = forcedCategory || searchParams.get("category") || "all";
  const paramSubcategory = forcedSubcategory || searchParams.get("subcategory") || "all";
  const paramSearch = searchParams.get("search") || "";
  const paramSort = searchParams.get("sort") || "";
  const paramDeals = forcedCategory === "bundle-deals" || searchParams.get("deals") === "true" || searchParams.get("deals") === "1";

  const defaultSortForParams = paramSort || initialSort || ((paramCategory !== "all" || paramSubcategory !== "all") ? "newest" : "random");

  // Local filter states
  const [selectedCategory, setSelectedCategory] = useState<string>(paramCategory);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(paramSubcategory);
  const [searchQuery, setSearchQuery] = useState<string>(paramSearch);
  const [minPriceInput, setMinPriceInput] = useState<string>("");
  const [maxPriceInput, setMaxPriceInput] = useState<string>("");
  const [appliedMinPrice, setAppliedMinPrice] = useState<number | null>(null);
  const [appliedMaxPrice, setAppliedMaxPrice] = useState<number | null>(null);
  const [onSaleOnly, setOnSaleOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>(defaultSortForParams);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);


  // Quick view modal state
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const { isInWishlist, toggleWishlist: globalToggleWishlist } = useWishlist();


  const updateUrl = useCallback((newCat: string, newSub: string, newSort?: string) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const hadPage = params.has("page");
    params.delete("page");
    if (newCat && newCat !== "all") {
      params.set("category", newCat);
    } else {
      params.delete("category");
    }
    if (newSub && newSub !== "all") {
      params.set("subcategory", newSub);
    } else {
      params.delete("subcategory");
    }
    if (newSort) {
      if ((newCat === "all" && newSub === "all" && newSort === "random") ||
          ((newCat !== "all" || newSub !== "all") && newSort === "newest")) {
        params.delete("sort");
      } else {
        params.set("sort", newSort);
      }
    }
    const qs = params.toString();
    let targetPathname = window.location.pathname;
    if (targetPathname.startsWith("/category/")) {
      targetPathname = newCat && newCat !== "all" ? `/category/${newCat}` : "/shop";
    }
    const newPath = qs ? `${targetPathname}?${qs}` : targetPathname;
    if (hadPage || targetPathname !== window.location.pathname) {
      router.push(newPath, { scroll: false });
    } else {
      window.history.pushState(null, "", newPath);
    }
  }, [router]);

  // Keep state in sync if URL parameters change (e.g. popstate / back / forward navigation)
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get("category") || "all";
      const sub = params.get("subcategory") || "all";
      const sort = params.get("sort");
      setSelectedCategory(cat);
      setSelectedSubcategory(sub);
      if (params.get("search")) {
        setSearchQuery(params.get("search") || "");
      }
      setSortBy(sort || (cat !== "all" || sub !== "all" ? "newest" : "random"));
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [searchParams]);

  // Auto-expand category if selected from URL
  useEffect(() => {
    if (selectedCategory && selectedCategory !== "all") {
      setExpandedCategories((prev) => ({ ...prev, [selectedCategory]: true }));
    }
  }, [selectedCategory]);

  const toggleCategoryExpand = (catId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    setSelectedSubcategory("all");
    const nextSort = catId !== "all" ? "newest" : "random";
    setSortBy(nextSort);
    setExpandedCategories((prev) => ({ ...prev, [catId]: true }));
    setMobileFilterOpen(false);
    updateUrl(catId, "all", nextSort);
  };

  const handleSelectSubcategory = (catId: string, subId: string) => {
    setSelectedCategory(catId);
    setSelectedSubcategory(subId);
    setSortBy("newest");
    setMobileFilterOpen(false);
    updateUrl(catId, subId, "newest");
  };

  const handleApplyPrice = (e: React.FormEvent) => {
    e.preventDefault();
    const min = parseFloat(minPriceInput);
    const max = parseFloat(maxPriceInput);
    setAppliedMinPrice(!isNaN(min) && min >= 0 ? min : null);
    setAppliedMaxPrice(!isNaN(max) && max >= 0 ? max : null);
  };

  const handleResetFilters = () => {
    setSelectedCategory("all");
    setSelectedSubcategory("all");
    setSearchQuery("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setOnSaleOnly(false);
    setSortBy("random");
    setMobileFilterOpen(false);
    updateUrl("all", "all", "random");
  };

  const toggleWishlist = (product: Product, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    globalToggleWishlist(product.id, product.name);
  };


  // Helper to extract numeric price
  const parsePrice = (priceStr?: string): number => {
    if (!priceStr) return 0;
    const num = parseFloat(priceStr.replace(/[^\d.]/g, ""));
    return isNaN(num) ? 0 : num;
  };

  // Sticky sidebar: a panel taller than the window can't stay fully in view, so it
  // scrolls with the page until its bottom edge reaches the bottom of the window
  // and then stays pinned there (top goes negative). A shorter panel pins at the top.
  const asideRef = useRef<HTMLElement | null>(null);
  const [stickyTop, setStickyTop] = useState(16);
  useEffect(() => {
    const node = asideRef.current;
    if (!node) return;
    const update = () => setStickyTop(Math.min(16, Math.round(window.innerHeight - node.offsetHeight - 16)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const PAGE_SIZE = propPageSize || 32;
  const paramPage = Math.max(1, Number(searchParams.get("page")) || Number(propCurrentPage) || 1);
  const currentPage = paramPage;
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [totalCount, setTotalCount] = useState(initialCount);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingFirst, setLoadingFirst] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const pageRef = useRef(currentPage);
  const requestRef = useRef(0);

  // Sync state when server props update (e.g. on navigation to ?page=N)
  useEffect(() => {
    setProducts(initialProducts);
    setTotalCount(initialCount);
    setHasMore(initialHasMore);
    pageRef.current = currentPage;
  }, [initialProducts, initialCount, initialHasMore, currentPage]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const buildPageUrl = useCallback(
    (n: number) => {
      const p = new URLSearchParams(searchParams ? searchParams.toString() : "");
      if (n <= 1) {
        p.delete("page");
      } else {
        p.set("page", String(n));
      }
      const qs = p.toString();
      const base = basePath || (typeof window !== "undefined" ? window.location.pathname : "/shop");
      return qs ? `${base}?${qs}` : base;
    },
    [searchParams, basePath]
  );

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, "...", totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
  }, [totalPages, currentPage]);

  // Query the server-rendered page corresponds to.
  const loadedKey = useRef(JSON.stringify([paramCategory, paramSubcategory, paramSearch, null, null, false, defaultSortForParams, paramDeals, currentPage]));

  const queryKey = JSON.stringify([
    selectedCategory,
    selectedSubcategory,
    searchQuery,
    appliedMinPrice,
    appliedMaxPrice,
    onSaleOnly,
    sortBy,
    paramDeals,
  ]);

  const buildQuery = useCallback(
    () => ({
      category: selectedCategory,
      subcategory: selectedSubcategory,
      search: searchQuery,
      minPrice: appliedMinPrice,
      maxPrice: appliedMaxPrice,
      onSale: onSaleOnly,
      deals: paramDeals,
      sort: sortBy,
      seed: sortBy === "random" ? seed : undefined,
    }),
    [selectedCategory, selectedSubcategory, searchQuery, appliedMinPrice, appliedMaxPrice, onSaleOnly, sortBy, seed, paramDeals]
  );

  // Filters changed: start again from page 1.
  useEffect(() => {
    if (queryKey === loadedKey.current) return; // already showing this query's page
    const controller = new AbortController();
    const requestId = ++requestRef.current;
    pageRef.current = currentPage;
    setLoadingFirst(true);
    setLoadError(false);
    getProductsPage(buildQuery(), currentPage, PAGE_SIZE, controller.signal)
      .then((data) => {
        if (requestId !== requestRef.current) return;
        loadedKey.current = queryKey;
        setProducts(data.results);
        setTotalCount(data.count);
        setHasMore(data.hasMore);
      })
      .catch((err) => {
        if (controller.signal.aborted || requestId !== requestRef.current) return;
        console.warn("[Shop] Failed to load products", err);
        setLoadError(true);
        setHasMore(false);
      })
      .finally(() => {
        if (requestId === requestRef.current) setLoadingFirst(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  // Resolve active category and subcategory objects accurately
  let parentCategory: Category | undefined = undefined;
  let subCategory: Category | undefined = undefined;

  if (selectedSubcategory && selectedSubcategory !== "all") {
    for (const cat of initialCategories) {
      const match = (cat.subcategories || []).find(
        (sc) => sc.id.toLowerCase() === selectedSubcategory.toLowerCase()
      );
      if (match) {
        subCategory = match;
        parentCategory = cat;
        break;
      }
    }
  }

  if (!parentCategory && selectedCategory && selectedCategory !== "all") {
    const topMatch = initialCategories.find(
      (c) => c.id.toLowerCase() === selectedCategory.toLowerCase()
    );
    if (topMatch) {
      parentCategory = topMatch;
    } else {
      for (const cat of initialCategories) {
        const subMatch = (cat.subcategories || []).find(
          (sc) => sc.id.toLowerCase() === selectedCategory.toLowerCase()
        );
        if (subMatch) {
          subCategory = subMatch;
          parentCategory = cat;
          break;
        }
      }
    }
  } else if (parentCategory && selectedCategory && selectedCategory !== "all" && parentCategory.id.toLowerCase() !== selectedCategory.toLowerCase()) {
    const explicitTopMatch = initialCategories.find(
      (c) => c.id.toLowerCase() === selectedCategory.toLowerCase()
    );
    if (explicitTopMatch) {
      parentCategory = explicitTopMatch;
    }
  }

  const currentCategoryObj = parentCategory;
  const currentSubcategoryObj = subCategory;
  const activeCategoryLabel = currentSubcategoryObj?.label || currentCategoryObj?.label;

  const activeFilterCount =
    (selectedCategory !== "all" ? 1 : 0) +
    (selectedSubcategory !== "all" ? 1 : 0) +
    (appliedMinPrice !== null || appliedMaxPrice !== null ? 1 : 0) +
    (onSaleOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  return (
    <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-28 sm:pb-12">
      {/* 1. Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs text-[#736E9B] mb-4 sm:mb-6 overflow-x-auto whitespace-nowrap">
        <Link href="/" prefetch={true} className="hover:text-[#FF4D6D] transition-colors font-medium shrink-0">
          Home
        </Link>
        <IconChevronRight className="w-3.5 h-3.5 text-[#A59FC2] shrink-0" />
        {paramDeals ? (
          <Link
            href="/shop?deals=true"
            className={`hover:text-[#FF4D6D] transition-colors font-medium shrink-0 ${
              selectedCategory === "all" ? "text-[#171136] font-bold" : ""
            }`}
          >
            Deals
          </Link>
        ) : (
          <button
            onClick={handleResetFilters}
            className={`hover:text-[#FF4D6D] transition-colors font-medium shrink-0 ${
              selectedCategory === "all" ? "text-[#171136] font-bold" : ""
            }`}
          >
            All Products
          </button>
        )}
        {currentCategoryObj && (
          <>
            <IconChevronRight className="w-3.5 h-3.5 text-[#A59FC2] shrink-0" />
            {currentSubcategoryObj ? (
              <Link
                href={`/shop?category=${encodeURIComponent(selectedCategory)}${paramDeals ? "&deals=true" : ""}`}
                className="hover:text-[#FF4D6D] transition-colors font-medium shrink-0"
              >
                {currentCategoryObj.label}
              </Link>
            ) : (
              <span className="text-[#171136] font-bold truncate">{currentCategoryObj.label}</span>
            )}
          </>
        )}
        {currentSubcategoryObj && (
          <>
            <IconChevronRight className="w-3.5 h-3.5 text-[#A59FC2] shrink-0" />
            <span className="text-[#171136] font-bold truncate">{currentSubcategoryObj.label}</span>
          </>
        )}
      </nav>

      {/* 2. Top Header Title & Sorting Control Bar */}
      {isCategory ? (
        <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 pb-3 border-b border-[#EAE3F7] mb-5 sm:mb-6">
          <span className="sr-only">
            {customH1 || (paramDeals && selectedCategory === "all" ? "Exclusive Deals & Bundles" : (activeCategoryLabel || "Shop All Products"))}
          </span>

          {/* Mobile Filter Toggle Button */}
          <button
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden flex items-center gap-2 bg-[#F6F1FF] hover:bg-[#EFE9FF] border border-[#EAE3F7] text-[#171136] font-bold text-xs sm:text-sm px-3.5 py-2 rounded-xl sm:rounded-full shadow-xs active:scale-95 transition-all"
          >
            <IconFilter className="w-4 h-4 text-[#FF4D6D]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="bg-[#FF4D6D] text-white text-[10px] font-extrabold w-4.5 h-4.5 rounded-full flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="hidden sm:inline text-xs font-semibold text-[#736E9B]">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                const nextSort = e.target.value;
                setSortBy(nextSort);
                updateUrl(selectedCategory, selectedSubcategory, nextSort);
              }}
              className="bg-white border border-[#EAE3F7] text-[#171136] font-semibold text-xs sm:text-sm rounded-xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 outline-none focus:border-[#FF4D6D] shadow-xs cursor-pointer"
            >
              <option value="random">Random / Featured</option>
              <option value="newest">Newest Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="discount">Biggest Discount</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 pb-4 border-b border-[#EAE3F7] mb-5 sm:mb-6">
          <div>
            <h1 className="font-[family-name:var(--font-display)] font-extrabold text-xl sm:text-3xl text-[#171136] tracking-tight">
              {customH1 || (paramDeals && selectedCategory === "all" ? "Exclusive Deals & Bundles" : (activeCategoryLabel || "Shop All Products"))}
            </h1>
            <p className="text-xs sm:text-sm text-[#736E9B] mt-0.5 sm:mt-1 font-medium">
              Showing <span className="font-bold text-[#171136]">{totalCount}</span>{" "}
              {paramDeals ? "bundle deal products" : "products"} {searchQuery ? `for "${searchQuery}"` : ""}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3">
            {/* Mobile Filter Toggle Button */}
            <button
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden flex items-center gap-2 bg-[#F6F1FF] hover:bg-[#EFE9FF] border border-[#EAE3F7] text-[#171136] font-bold text-xs sm:text-sm px-3.5 py-2 rounded-xl sm:rounded-full shadow-xs active:scale-95 transition-all"
            >
              <IconFilter className="w-4 h-4 text-[#FF4D6D]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="bg-[#FF4D6D] text-white text-[10px] font-extrabold w-4.5 h-4.5 rounded-full flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="hidden sm:inline text-xs font-semibold text-[#736E9B]">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => {
                  const nextSort = e.target.value;
                  setSortBy(nextSort);
                  updateUrl(selectedCategory, selectedSubcategory, nextSort);
                }}
                className="bg-white border border-[#EAE3F7] text-[#171136] font-semibold text-xs sm:text-sm rounded-xl px-2.5 sm:px-3.5 py-2 sm:py-2.5 outline-none focus:border-[#FF4D6D] shadow-xs cursor-pointer"
              >
                <option value="random">Random / Featured</option>
                <option value="newest">Newest Arrivals</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="discount">Biggest Discount</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Intro Text Section (Omitted on category archive pages per user request) */}
      {!isCategory && introText && (
        <div className="mb-6 max-w-[860px] text-sm sm:text-[15px] text-[#4C4566] leading-[1.75] space-y-3 bg-white/70 p-4 sm:p-5 rounded-2xl border border-[#EAE3F7]/90 shadow-xs">
          {introText.split("\n\n").map((para, i) => (
            <p key={i}>{para.trim()}</p>
          ))}
        </div>
      )}

      {/* 3. Main Layout: Left Sidebar + Product Grid */}
      <div className="flex flex-col lg:flex-row items-start gap-6 xl:gap-8">
        
        {/* Desktop Sidebar (Left filter system) */}
        <aside ref={asideRef} style={{ top: stickyTop }} className="hidden lg:block lg:sticky w-[280px] shrink-0 bg-white border border-[#EAE3F7] rounded-[22px] shadow-[0_16px_0_-4px_rgba(23,17,54,0.06)] p-5 space-y-6">
          <FilterSidebarContent
            categories={initialCategories}
            totalCount={initialCount}
            selectedCategory={selectedCategory}
            selectedSubcategory={selectedSubcategory}
            expandedCategories={expandedCategories}
            toggleCategoryExpand={toggleCategoryExpand}
            handleSelectCategory={handleSelectCategory}
            handleSelectSubcategory={handleSelectSubcategory}
            minPriceInput={minPriceInput}
            maxPriceInput={maxPriceInput}
            setMinPriceInput={setMinPriceInput}
            setMaxPriceInput={setMaxPriceInput}
            handleApplyPrice={handleApplyPrice}
            onSaleOnly={onSaleOnly}
            setOnSaleOnly={setOnSaleOnly}
            handleResetFilters={handleResetFilters}
            activeFilterCount={activeFilterCount}
          />
        </aside>

        {/* Product Grid Area */}
        <div className="flex-1 w-full min-w-0">
          
          {/* Active Filter Chips */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5 p-3 bg-[#FAF7FF] border border-[#EAE3F7] rounded-xl">
              <span className="text-xs font-bold text-[#736E9B]">Active Filters:</span>

              {selectedCategory !== "all" && (
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#FF4D6D]/30 text-[#FF4D6D] text-xs font-bold px-2.5 py-1 rounded-full shadow-xs">
                  Category: {parentCategory?.label || selectedCategory}
                  <button
                    onClick={() => {
                      setSelectedCategory("all");
                      setSelectedSubcategory("all");
                      setSortBy("random");
                      updateUrl("all", "all", "random");
                    }}
                    className="hover:opacity-75 cursor-pointer"
                    title="Remove category filter"
                  >
                    <IconX className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedSubcategory !== "all" && (
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#7B5CFF]/30 text-[#7B5CFF] text-xs font-bold px-2.5 py-1 rounded-full shadow-xs">
                  Subcategory: {subCategory?.label || selectedSubcategory}
                  <button
                    onClick={() => {
                      setSelectedSubcategory("all");
                      const nextSort = selectedCategory !== "all" ? "newest" : "random";
                      setSortBy(nextSort);
                      updateUrl(selectedCategory, "all", nextSort);
                    }}
                    className="hover:opacity-75 cursor-pointer"
                    title="Remove subcategory filter"
                  >
                    <IconX className="w-3 h-3" />
                  </button>
                </span>
              )}

              {(appliedMinPrice !== null || appliedMaxPrice !== null) && (
                <span className="inline-flex items-center gap-1.5 bg-white border border-[#EAE3F7] text-[#171136] text-xs font-bold px-2.5 py-1 rounded-full shadow-xs">
                  Price: ৳{appliedMinPrice ?? 0} - ৳{appliedMaxPrice ?? "Max"}
                  <button
                    onClick={() => {
                      setAppliedMinPrice(null);
                      setAppliedMaxPrice(null);
                      setMinPriceInput("");
                      setMaxPriceInput("");
                    }}
                    className="hover:opacity-75"
                  >
                    <IconX className="w-3 h-3" />
                  </button>
                </span>
              )}

              <button
                onClick={handleResetFilters}
                className="text-xs font-bold text-[#FF4D6D] hover:underline ml-auto"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Grid of Products */}
          {loadingFirst ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-[#EAE3F7] rounded-[24px] p-8 sm:p-12 text-center flex flex-col items-center justify-center">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#FFF1F4] flex items-center justify-center mb-4">
                <IconSearch className="w-7 h-7 sm:w-8 sm:h-8 text-[#FF4D6D]" />
              </div>
              <h3 className="font-[family-name:var(--font-display)] font-extrabold text-base sm:text-lg text-[#171136]">
                No products found
              </h3>
              <p className="text-xs sm:text-sm text-[#736E9B] mt-1 max-w-sm">
                We couldn't find any products matching your current filters. Try changing or clearing your filter settings.
              </p>
              <button
                onClick={handleResetFilters}
                className="mt-5 bg-[#FF4D6D] hover:bg-[#ff3358] text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-full shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4.5">
                {products.map((product) => {
                  const isWishlisted = isInWishlist(product.id);
                  const regularPrice = product.regularPrice || product.originalPrice;
                  const discountedPrice = product.discountedPrice || product.price;
                  const discountPercent =
                    product.discountPercent ||
                    (() => {
                      const reg = parsePrice(regularPrice);
                      const disc = parsePrice(discountedPrice);
                      if (reg > disc && disc > 0) return Math.round(((reg - disc) / reg) * 100);
                      return null;
                    })();

                  return (
                    <div
                      key={product.id}
                      className="relative bg-white border border-[#EAE3F7] rounded-2xl sm:rounded-[20px] shadow-[0_10px_0_-5px_rgba(23,17,54,0.06)] hover:shadow-[0_16px_28px_-6px_rgba(23,17,54,0.12)] overflow-hidden flex flex-col group transition-all hover:-translate-y-1"
                    >
                      {/* Top Image Box */}
                      <div className="relative w-full aspect-square bg-[#FAF7FF] overflow-hidden">
                        {discountPercent ? (
                          <span className="absolute left-2 top-2 bg-[#FF4D6D] text-white text-[9px] sm:text-[10.5px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-full z-10 shadow-xs">
                            {discountPercent}% OFF
                          </span>
                        ) : null}

                        {/* Top Right Actions (Heart + Quick View Eye) */}
                        <div className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 z-10 flex flex-col gap-1 sm:gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            aria-label="Wishlist"
                            onClick={(e) => toggleWishlist(product, e)}
                            className={`w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full bg-white/95 backdrop-blur-md flex items-center justify-center shadow-xs transition-colors cursor-pointer ${
                              isWishlisted ? "text-[#FF4D6D]" : "text-[#736E9B] hover:text-[#FF4D6D]"
                            }`}
                          >
                            <IconHeart className="w-3.5 h-3.5" style={{ fill: isWishlisted ? "#FF4D6D" : "none" }} />
                          </button>


                          <button
                            type="button"
                            aria-label="Quick View"
                            onClick={() => setQuickViewProduct(product)}
                            className="w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full bg-white/95 backdrop-blur-md flex items-center justify-center shadow-xs text-[#736E9B] hover:text-[#7B5CFF] transition-colors cursor-pointer"
                          >
                            <IconEye className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <Link
                          href={`/product/${product.slug || product.id}`}
                          className="w-full h-full block relative"
                        >
                          <Image
                            src={getMediaUrl(product.image || product.image_file)}
                            alt={product.name}
                            fill
                            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        </Link>
                      </div>

                      {/* Card Content Details */}
                      <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between gap-1.5 sm:gap-2.5">
                        <div>
                          <span
                            className="text-[8.5px] sm:text-[10px] font-bold tracking-wide uppercase block truncate"
                            style={{ color: product.categoryColor || "#7B5CFF" }}
                          >
                            {product.category}
                          </span>
                          <Link
                            href={`/product/${product.slug || product.id}`}
                            className="font-[family-name:var(--font-display)] font-extrabold text-[12px] sm:text-[14.5px] text-[#171136] hover:text-[#FF4D6D] transition-colors line-clamp-2 mt-0.5 leading-snug"
                          >
                            {product.name}
                          </Link>
                        </div>

                        {/* Price & Add to Cart Action Button */}
                        <div className="pt-2 sm:pt-2.5 border-t border-[#F0EBF9] flex items-center justify-between gap-1.5 mt-auto">
                          <div className="flex flex-col min-w-0">
                            <span className="font-[family-name:var(--font-display)] font-extrabold text-[13px] sm:text-[16px] text-[#171136] leading-none truncate">
                              {discountedPrice}
                            </span>
                            {regularPrice && regularPrice !== discountedPrice && (
                              <span className="text-[9.5px] sm:text-[11px] text-[#736E9B] line-through font-medium mt-0.5 truncate">
                                {regularPrice}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              addToCart(product, 1, true);
                            }}
                            disabled={product.stock === 0 && product.productType === "grouped"}
                            aria-label={`${product.stock === 0 && product.productType !== "grouped" ? "Pre-order" : "Add"} ${product.name}`}
                            title={`${product.stock === 0 && product.productType !== "grouped" ? "Pre-order" : "Add"} ${product.name}`}
                            className="inline-flex items-center justify-center gap-1 sm:gap-1.5 bg-[#FF4D6D] hover:bg-[#E63956] text-white text-[11px] sm:text-[12.5px] font-bold px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-full shadow-[0_3px_10px_rgba(255,77,109,0.28)] active:scale-95 transition-all cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <IconBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                            <span className="hidden min-[380px]:inline font-extrabold">
                              {product.stock === 0 ? (product.productType === "grouped" ? "Sold out" : "Pre-order") : "Add"}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* SEO Server-Rendered Pagination Navigation */}
              {totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="mt-10 mb-6 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 select-none"
                >
                  {/* Previous Link */}
                  {currentPage > 1 ? (
                    <Link
                      href={buildPageUrl(currentPage - 1)}
                      className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#171136] bg-white border border-[#EAE3F7] hover:border-[#6B3BF7] hover:text-[#6B3BF7] transition-all shadow-sm active:scale-95"
                      aria-label="Go to previous page"
                    >
                      <IconChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </Link>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#8A84A6]/50 bg-[#F6F1FF]/50 border border-transparent cursor-not-allowed"
                      aria-disabled="true"
                    >
                      <IconChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </span>
                  )}

                  {/* Page Numbers */}
                  <div className="flex items-center gap-1 sm:gap-1.5">
                    {pageNumbers.map((p: number | string, idx: number) => {
                      if (p === "...") {
                        return (
                          <span
                            key={`ellipsis-${idx}`}
                            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center text-xs font-bold text-[#8A84A6]"
                          >
                            …
                          </span>
                        );
                      }
                      const num = Number(p);
                      const isCurrent = num === currentPage;
                      return isCurrent ? (
                        <span
                          key={num}
                          aria-current="page"
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-xs sm:text-sm font-extrabold text-white bg-[#6B3BF7] shadow-md shadow-[#6B3BF7]/25"
                        >
                          {num}
                        </span>
                      ) : (
                        <Link
                          key={num}
                          href={buildPageUrl(num)}
                          aria-label={`Go to page ${num}`}
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-xs sm:text-sm font-bold text-[#171136] bg-white border border-[#EAE3F7] hover:border-[#6B3BF7] hover:text-[#6B3BF7] transition-all shadow-sm active:scale-95"
                        >
                          {num}
                        </Link>
                      );
                    })}
                  </div>

                  {/* Next Link */}
                  {currentPage < totalPages ? (
                    <Link
                      href={buildPageUrl(currentPage + 1)}
                      className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-[#171136] bg-white border border-[#EAE3F7] hover:border-[#6B3BF7] hover:text-[#6B3BF7] transition-all shadow-sm active:scale-95"
                      aria-label="Go to next page"
                    >
                      <span>Next</span>
                      <IconChevronRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#8A84A6]/50 bg-[#F6F1FF]/50 border border-transparent cursor-not-allowed"
                      aria-disabled="true"
                    >
                      <span>Next</span>
                      <IconChevronRight className="w-4 h-4" />
                    </span>
                  )}
                </nav>
              )}

              {/* Total count indicator */}
              <div className="text-center py-2">
                <p className="text-xs text-[#8A84A6] font-medium">
                  Showing page <span className="font-bold text-[#171136]">{currentPage}</span> of{" "}
                  <span className="font-bold text-[#171136]">{totalPages}</span> ({totalCount} total products)
                </p>
              </div>
            </>
          )}
        </div>

      </div>

      {/* 4. Mobile Filter Slide-out Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileFilterOpen(false)}
          />

          {/* Drawer Content */}
          <div className="relative z-10 w-[85%] max-w-[320px] bg-white h-full overflow-y-auto p-5 shadow-2xl flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#EAE3F7] mb-5">
              <div className="flex items-center gap-2">
                <IconFilter className="w-4 h-4 text-[#FF4D6D]" />
                <h3 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                  Filter Products
                </h3>
              </div>
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F6F1FF] flex items-center justify-center text-[#736E9B]"
              >
                <IconX className="w-4 h-4" />
              </button>
            </div>

            <FilterSidebarContent
              categories={initialCategories}
              totalCount={initialCount}
              selectedCategory={selectedCategory}
              selectedSubcategory={selectedSubcategory}
              expandedCategories={expandedCategories}
              toggleCategoryExpand={toggleCategoryExpand}
              handleSelectCategory={handleSelectCategory}
              handleSelectSubcategory={handleSelectSubcategory}
              minPriceInput={minPriceInput}
              maxPriceInput={maxPriceInput}
              setMinPriceInput={setMinPriceInput}
              setMaxPriceInput={setMaxPriceInput}
              handleApplyPrice={handleApplyPrice}
              onSaleOnly={onSaleOnly}
              setOnSaleOnly={setOnSaleOnly}
              handleResetFilters={handleResetFilters}
              activeFilterCount={activeFilterCount}
            />
          </div>
        </div>
      )}

      {/* 5. Quick View Modal */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setQuickViewProduct(null)}
          />
          <div className="relative z-10 bg-white rounded-[24px] sm:rounded-[28px] max-w-2xl w-full p-5 sm:p-8 shadow-2xl border border-[#EAE3F7] animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto flex flex-col sm:flex-row gap-5 sm:gap-6">
            <button
              onClick={() => setQuickViewProduct(null)}
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#F6F1FF] hover:bg-[#EFE9FF] flex items-center justify-center text-[#171136] cursor-pointer"
            >
              <IconX className="w-4 h-4" />
            </button>

            <div className="sm:w-1/2 h-[180px] sm:h-auto bg-[#FAF7FF] rounded-2xl flex items-center justify-center p-4">
              <Image
                src={getMediaUrl(quickViewProduct.image || quickViewProduct.image_file)}
                alt={quickViewProduct.name}
                width={180}
                height={220}
                className="max-h-[160px] sm:max-h-[190px] w-auto drop-shadow-md object-contain"
              />
            </div>

            <div className="sm:w-1/2 flex flex-col justify-between gap-4">
              <div>
                <span className="text-xs font-extrabold uppercase text-[#7B5CFF]">
                  {quickViewProduct.category}
                </span>
                <h3 className="font-[family-name:var(--font-display)] font-extrabold text-lg sm:text-xl text-[#171136] mt-1 leading-tight">
                  {quickViewProduct.name}
                </h3>
                <p className="text-xs text-[#736E9B] mt-2 line-clamp-3 leading-relaxed">
                  {quickViewProduct.description || "Authentic limited collector item from the Kawaii Subete universe."}
                </p>

                <div className="mt-3 sm:mt-4 flex items-baseline gap-2">
                  <span className="font-[family-name:var(--font-display)] font-extrabold text-xl sm:text-2xl text-[#171136]">
                    {quickViewProduct.discountedPrice || quickViewProduct.price}
                  </span>
                  {quickViewProduct.regularPrice && (
                    <span className="text-xs sm:text-sm text-[#736E9B] line-through">
                      {quickViewProduct.regularPrice}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => {
                    addToCart(quickViewProduct, 1, true);
                    setQuickViewProduct(null);
                  }}
                  className="flex-1 bg-[#FF4D6D] hover:bg-[#E63956] text-white flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm py-2.5 sm:py-3 rounded-full shadow-[0_4px_12px_rgba(255,77,109,0.28)] active:scale-95 transition-all cursor-pointer"
                >
                  <IconBag className="w-4 h-4 text-white" />
                  <span>{quickViewProduct.stock === 0 && quickViewProduct.productType !== "grouped" ? "Pre-order" : "Add to Cart"}</span>
                </button>
                <Link
                  href={`/product/${quickViewProduct.slug || quickViewProduct.id}`}
                  onClick={() => setQuickViewProduct(null)}
                  className="px-4 py-2.5 sm:py-3 bg-[#F6F1FF] hover:bg-[#EFE9FF] text-[#171136] text-center font-bold text-xs sm:text-sm rounded-full transition-all"
                >
                  Details
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// Reusable Filter Sidebar Content (Used for Desktop sidebar & Mobile Drawer)
function FilterSidebarContent({
  categories,
  totalCount,
  selectedCategory,
  selectedSubcategory,
  expandedCategories,
  toggleCategoryExpand,
  handleSelectCategory,
  handleSelectSubcategory,
  minPriceInput,
  maxPriceInput,
  setMinPriceInput,
  setMaxPriceInput,
  handleApplyPrice,
  onSaleOnly,
  setOnSaleOnly,
  handleResetFilters,
  activeFilterCount,
}: any) {
  return (
    <div className="space-y-6">
      
      {/* 1. CATEGORIES ACCORDION */}
      <div>
        <h4 className="text-[12px] font-extrabold tracking-wider text-[#FF4D6D] uppercase mb-3">
          CATEGORIES
        </h4>
        <div className="flex flex-col gap-1">
          {/* All Products Option */}
          <button
            onClick={() => handleSelectCategory("all")}
            className={`flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-bold transition-all text-left ${
              selectedCategory === "all"
                ? "bg-[#FFF1F4] text-[#FF4D6D] border-l-3 border-[#FF4D6D]"
                : "text-[#3B3468] hover:bg-[#FAF7FF]"
            }`}
          >
            <span>All Products</span>
            <span className="text-[11px] text-[#736E9B] font-semibold">{totalCount}</span>
          </button>

          {/* Parent Categories with Subcategory expansion */}
          {categories.map((cat: Category) => {
            const isSelected = selectedCategory.toLowerCase() === cat.id.toLowerCase();
            const isExpanded = !!expandedCategories[cat.id];
            const subs = cat.subcategories || [];

            return (
              <div key={cat.id} className="flex flex-col">
                <div
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#F3EEFF] text-[#171136] font-bold"
                      : "text-[#3B3468] hover:bg-[#FAF7FF]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span
                      className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat.color}20` }}
                    >
                      <CategoryGlyph id={cat.id} color={cat.color} icon={cat.category_icon || cat.categoryIcon || cat.icon_type} />
                    </span>
                    <span className="truncate uppercase text-[12px]">{cat.label}</span>
                  </div>

                  {subs.length > 0 ? (
                    <button
                      type="button"
                      onClick={(e) => toggleCategoryExpand(cat.id, e)}
                      className="w-6 h-6 rounded-md hover:bg-black/5 flex items-center justify-center text-[#736E9B]"
                    >
                      <IconChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                      />
                    </button>
                  ) : null}
                </div>

                {/* Subcategories (Expanded view) */}
                {isExpanded && subs.length > 0 && (
                  <div className="ml-7 pl-2.5 border-l-2 border-[#EAE3F7] my-1 flex flex-col gap-1">
                    {subs.map((sub: SubCategory) => {
                      const isSubSelected =
                        isSelected && selectedSubcategory === sub.id;
                      return (
                        <button
                          key={sub.id}
                          onClick={() => handleSelectSubcategory(cat.id, sub.id)}
                          className={`text-left text-[12px] py-1 px-2 rounded-lg transition-colors flex items-center justify-between ${
                            isSubSelected
                              ? "font-bold text-[#FF4D6D] bg-[#FFF1F4]"
                              : "text-[#736E9B] hover:text-[#171136] hover:bg-[#FAF7FF]"
                          }`}
                        >
                          <span className="truncate">{sub.label}</span>
                          {isSubSelected && <IconCheck className="w-3 h-3 text-[#FF4D6D] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <hr className="border-[#F0EBF9]" />

      {/* 2. PRICE RANGE (Exact Match to Reference Image) */}
      <div>
        <h4 className="text-[12px] font-extrabold tracking-wider text-[#171136] uppercase mb-1">
          PRICE RANGE
        </h4>
        <p className="text-[11px] text-[#736E9B] font-medium mb-2.5">
          ৳0 - ৳15,000+
        </p>
        <form onSubmit={handleApplyPrice} className="space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              type="number"
              placeholder="Min"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              className="w-full bg-[#FAF7FF] border border-[#EAE3F7] rounded-xl px-3 py-1.5 text-xs text-[#171136] outline-none focus:border-[#FF4D6D]"
            />
            <span className="text-[#736E9B] text-xs font-bold">-</span>
            <input
              type="number"
              placeholder="Max"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              className="w-full bg-[#FAF7FF] border border-[#EAE3F7] rounded-xl px-3 py-1.5 text-xs text-[#171136] outline-none focus:border-[#FF4D6D]"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-[#FFF1F4] hover:bg-[#ffe2e8] text-[#FF4D6D] font-extrabold text-xs py-2 rounded-xl border border-[#FF4D6D]/20 active:scale-98 transition-all cursor-pointer"
          >
            Apply
          </button>
        </form>
      </div>

      {/* 5. RESET ALL FILTERS */}
      {activeFilterCount > 0 && (
        <button
          onClick={handleResetFilters}
          className="w-full bg-[#FAF7FF] hover:bg-[#F3EEFF] border border-[#EAE3F7] text-[#736E9B] hover:text-[#171136] font-bold text-xs py-2.5 rounded-xl transition-all"
        >
          Reset All Filters ({activeFilterCount})
        </button>
      )}

    </div>
  );
}

export default function ShopCatalog(props: ShopCatalogProps) {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-[#736E9B]">Loading Shop...</div>}>
      <ShopCatalogContent {...props} />
    </Suspense>
  );
}
