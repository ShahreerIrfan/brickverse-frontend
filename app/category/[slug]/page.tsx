import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import NavLinks from "@/components/NavLinks";
import ShopCatalog from "@/components/ShopCatalog";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import { getCategories, getServerApiBaseUrl } from "@/lib/api";
import { getCategorySeo, buildCategoryJsonLd, isValidCategorySlug, getSubcategoriesForCategory, SITE_URL } from "@/lib/seoData";
import type { Product } from "@/components/productData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{
    subcategory?: string;
    search?: string;
    sort?: string;
    page?: string;
  }>;
}

async function verifyCategoryExists(slug: string, apiBase: string): Promise<boolean> {
  if (isValidCategorySlug(slug)) return true;
  try {
    const categories = await getCategories(apiBase);
    return categories.some(
      (c) =>
        c.slug === slug ||
        c.id === slug ||
        (c.label || "").toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug
    );
  } catch {
    return false;
  }
}

export async function generateMetadata({ params, searchParams }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolvedParams = searchParams ? await searchParams : {};
  const apiBase = await getServerApiBaseUrl();
  const exists = await verifyCategoryExists(slug, apiBase);
  if (!exists) {
    notFound();
  }

  const seo = getCategorySeo(slug);
  const pageNum = Math.max(1, Number(resolvedParams?.page) || 1);
  const baseCanonical = `${SITE_URL}/category/${seo.slug}`;
  const canonicalUrl = pageNum > 1 ? `${baseCanonical}?page=${pageNum}` : baseCanonical;

  // PART E — Zero-product category noindex protection (e.g. empty bundle-deals)
  const isBundleDeals = seo.slug === "bundle-deals";
  const checkQs = new URLSearchParams({
    page: "1",
    page_size: "1",
  });
  if (isBundleDeals) {
    checkQs.set("deals", "true");
  } else {
    checkQs.set("category", seo.apiSlugs[0] || seo.slug);
  }
  let isZeroProducts = false;
  try {
    const res = await fetch(`${apiBase}/products/?${checkQs.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const count = typeof data?.count === "number" ? data.count : Array.isArray(data?.results) ? data.results.length : Array.isArray(data) ? data.length : 0;
      if (count === 0) isZeroProducts = true;
    }
  } catch {
    // fallback
  }

  return {
    title: seo.title,
    description: seo.description,
    ...(isZeroProducts ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: canonicalUrl,
      siteName: "Kawaii Subete",
      locale: "en_BD",
      type: "website",
    },
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { slug } = await params;
  const apiBase = await getServerApiBaseUrl();
  const exists = await verifyCategoryExists(slug, apiBase);
  if (!exists) {
    notFound();
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const seo = getCategorySeo(slug);

  const currentPage = Math.max(1, Number(resolvedParams?.page) || 1);
  const pageSize = 24;

  const isBundleDeals = seo.slug === "bundle-deals";
  const initialSort = resolvedParams?.sort || "newest";

  const qs = new URLSearchParams({
    page: String(currentPage),
    page_size: String(pageSize),
    sort: initialSort,
  });

  if (isBundleDeals) {
    qs.set("deals", "true");
  } else {
    // Pass canonical slug or mapped api slug
    qs.set("category", seo.apiSlugs[0] || seo.slug);
  }

  if (resolvedParams?.subcategory && resolvedParams.subcategory !== "all") {
    qs.set("subcategory", resolvedParams.subcategory);
  }
  if (resolvedParams?.search?.trim()) {
    qs.set("search", resolvedParams.search.trim());
  }

  const [pageData, categories] = await Promise.all([
    fetch(`${apiBase}/products/?${qs.toString()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    getCategories(apiBase),
  ]);

  const products: Product[] = Array.isArray(pageData?.results) ? pageData.results : [];
  const totalCount = typeof pageData?.count === "number" ? pageData.count : products.length;

  // STEP 6 FIX 3: Out-of-range pagination clamp / redirect to last valid page
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (currentPage > totalPages && totalCount > 0) {
    const redirectQs = new URLSearchParams();
    if (resolvedParams?.subcategory && resolvedParams.subcategory !== "all") {
      redirectQs.set("subcategory", resolvedParams.subcategory);
    }
    if (resolvedParams?.search?.trim()) {
      redirectQs.set("search", resolvedParams.search.trim());
    }
    if (resolvedParams?.sort) {
      redirectQs.set("sort", resolvedParams.sort);
    }
    if (totalPages > 1) {
      redirectQs.set("page", String(totalPages));
    }
    const queryStr = redirectQs.toString();
    redirect(queryStr ? `/category/${seo.slug}?${queryStr}` : `/category/${seo.slug}`);
  }

  // Resolve subcategories for crawler link graph and semantic SEO
  const staticSubcategories = getSubcategoriesForCategory(seo.slug);
  const currentCategoryObj = categories.find(
    (c) =>
      c.slug === seo.slug ||
      c.id === seo.slug ||
      (seo.apiSlugs && seo.apiSlugs.includes(c.slug || c.id)) ||
      (c.label || "").toLowerCase().replace(/[^a-z0-9]+/g, "-") === seo.slug
  );
  const dynamicSubcategories = (currentCategoryObj?.subcategories || []).map((s: any) => ({
    slug: s.slug || s.id,
    label: s.label || s.name || s.id,
  }));
  const subcategoryMap = new Map<string, { slug: string; label: string }>();
  for (const s of [...staticSubcategories, ...dynamicSubcategories]) {
    if (s.slug && !subcategoryMap.has(s.slug)) {
      subcategoryMap.set(s.slug, s);
    }
  }
  const displaySubcategories = Array.from(subcategoryMap.values());

  const jsonLd = buildCategoryJsonLd(
    seo.h1,
    seo.slug,
    totalCount,
    products,
    seo.introText || seo.description
  );

  return (
    <div className="flex flex-col min-h-screen bg-[#FFF6EE] pb-16 lg:pb-0">
      {/* Category Structured Data (BreadcrumbList + CollectionPage + ItemList) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Navbar categories={categories} />
      <NavLinks />

      {/* Semantic SEO Section: Crawled by Googlebot & Search Engines; visually hidden with sr-only so user UI remains clean */}
      <section className="sr-only" aria-label={`${seo.h1} - Category Overview & Subcategories`}>
        <h1>{seo.h1}</h1>
        {seo.introText && (
          <div className="seo-description">
            {seo.introText.split("\n\n").map((para, i) => (
              <p key={i}>{para.trim()}</p>
            ))}
          </div>
        )}
        {displaySubcategories.length > 0 && (
          <nav aria-label={`${seo.h1} Subcategories`}>
            <h2>Subcategories in {seo.h1}</h2>
            <ul>
              {displaySubcategories.map((sub) => (
                <li key={sub.slug}>
                  <a href={`/category/${seo.slug}/${sub.slug}`}>
                    {sub.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </section>

      <main className="flex-1">
        <ShopCatalog
          initialProducts={products}
          initialCount={totalCount}
          initialHasMore={Boolean(pageData?.hasMore)}
          initialCategories={categories}
          initialSort={initialSort}
          forcedCategory={isBundleDeals ? "bundle-deals" : seo.slug}
          customH1={seo.h1}
          isCategoryArchive={true}
          basePath={`/category/${seo.slug}`}
          currentPage={currentPage}
          pageSize={pageSize}
        />
      </main>

      <Footer />
      <BottomNav />
    </div>
  );
}

