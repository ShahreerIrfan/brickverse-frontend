import { ProductSection, Category, Product, HeroSlide, PromoBanner } from "@/components/productData";
import type { BlogPost, BlogPostListResponse, BlogPostDraft, BlogCategoryRef, BlogTagRef } from "@/lib/blogTypes";

// API Base URL - Single source of truth from environment variable (NEXT_PUBLIC_API_URL)
export function getApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }
  // Fallback for local development when env variable is not set
  return "http://127.0.0.1:8000/api";
}

export async function getServerApiBaseUrl(): Promise<string> {
  return getApiBaseUrl();
}

export function getMediaUrl(path?: string | null): string {
  if (!path) return "/images/figure-samurai-red.svg";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("blob:") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  if (path.startsWith("/images/")) {
    return path;
  }
  const apiBase = getApiBaseUrl().replace(/\/api\/?$/, "");
  if (path.startsWith("/media/")) {
    return `${apiBase}${path}`;
  }
  if (path.startsWith("media/")) {
    return `${apiBase}/${path}`;
  }
  if (path.startsWith("/products/") || path.startsWith("products/")) {
    const clean = path.startsWith("/") ? path : `/${path}`;
    return `${apiBase}/media${clean}`;
  }
  return `${apiBase}/media/${path.replace(/^\/+/, "")}`;
}

const getApi = () => getApiBaseUrl();

export function getAuthHeaders(isFormData = false): Record<string, string> {
  const headers: Record<string, string> = isFormData ? {} : { "Content-Type": "application/json" };
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("brickverse_auth_user");
      if (stored) {
        const u = JSON.parse(stored);
        if (u?.token) {
          headers["Authorization"] = `Bearer ${u.token}`;
          headers["X-Session-Token"] = u.token;
        }
      }
    } catch {
      // ignore
    }
  }
  return headers;
}

// -------------------------------------------------------------
// Products App APIs
// -------------------------------------------------------------
export async function getProductSections(apiBaseOverride?: string): Promise<ProductSection[]> {
  try {
    const base = apiBaseOverride || getApiBaseUrl();
    const res = await fetch(`${base}/sections/`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("[API] Products API unreachable:", error);
    return [];
  }
}

// Storefront: admin-selected top-level categories as homepage sections, each
// with its newest products, mapped onto the ProductSection shape ProductGrid
// already renders. Empty when the admin hasn't picked any (callers then fall
// back to the fixed sections).
export async function getHomepageSections(apiBaseOverride?: string): Promise<ProductSection[]> {
  try {
    const base = apiBaseOverride || getApiBaseUrl();
    const res = await fetch(`${base}/products/homepage-sections/?limit=10`, { next: { revalidate: 30 } });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    type HomepageSectionPayload = { id: string; label: string; color: string; productCount: number; products?: Product[] };
    return (data as HomepageSectionPayload[]).map((s) => ({
      id: s.id,
      eyebrow: "",
      eyebrowColor: s.color,
      title: s.label,
      itemCount: `${s.productCount} items`,
      accent: s.color,
      products: s.products || [],
      href: `/shop?category=${encodeURIComponent(s.id)}`,
    }));
  } catch (error) {
    console.warn("[API] Homepage sections API unreachable:", error);
    return [];
  }
}

// Fetch newest products across all categories for the homepage "New Arrivals" section
export async function getNewArrivals(limit = 10, apiBaseOverride?: string): Promise<Product[]> {
  try {
    const base = apiBaseOverride || getApiBaseUrl();
    const res = await fetch(`${base}/products/?page=1&page_size=${limit}&sort=newest`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data)) return data.slice(0, limit);
    return [];
  } catch (error) {
    console.warn("[API] Failed to fetch new arrivals:", error);
    return [];
  }
}

export async function getCategories(apiBaseOverride?: string): Promise<Category[]> {
  try {
    const base = apiBaseOverride || getApiBaseUrl();
    const res = await fetch(`${base}/categories/`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("[API] Categories API unreachable:", error);
    return [];
  }
}

// Public: active hero carousel slides, in display order.
export async function getHeroSlides(apiBaseOverride?: string): Promise<HeroSlide[]> {
  try {
    const base = apiBaseOverride || getApiBaseUrl();
    const res = await fetch(`${base}/marketing/hero-slides/`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("[API] Hero slides API unreachable:", error);
    return [];
  }
}

// Admin: every hero slide, active or not.
export async function getHeroSlidesAdmin(): Promise<HeroSlide[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/hero-slides/all/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("[API] Hero slides API unreachable:", error);
    return [];
  }
}

export async function createHeroSlide(data: FormData) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/hero-slides/all/`, {
      method: "POST",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: data,
    });
    const result = await res.json();
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to create hero slide" };
  }
}

export async function updateHeroSlide(id: number, data: FormData) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/hero-slides/${id}/`, {
      method: "PATCH",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: data,
    });
    const result = await res.json();
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to update hero slide" };
  }
}

export async function deleteHeroSlide(id: number) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/hero-slides/${id}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

// Public: active promo banners (up to 2) in display order.
export async function getPromoBanners(apiBaseOverride?: string): Promise<PromoBanner[]> {
  try {
    const base = apiBaseOverride || getApiBaseUrl();
    const res = await fetch(`${base}/marketing/promo-banners/`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("[API] Promo banners API unreachable:", error);
    return [];
  }
}

// Admin: all promo banners.
export async function getPromoBannersAdmin(): Promise<PromoBanner[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/promo-banners/all/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("[API] Promo banners admin API unreachable:", error);
    return [];
  }
}

export async function createPromoBanner(data: FormData) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/promo-banners/all/`, {
      method: "POST",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: data,
    });
    const result = await res.json();
    return { success: res.ok, data: result, error: res.ok ? undefined : (result.error || describeApiError(result) || "Failed to create promo banner") };
  } catch (error) {
    return { success: false, error: "Failed to create promo banner" };
  }
}

export async function updatePromoBanner(id: number, data: FormData) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/promo-banners/${id}/`, {
      method: "PATCH",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: data,
    });
    const result = await res.json();
    return { success: res.ok, data: result, error: res.ok ? undefined : (result.error || describeApiError(result) || "Failed to update promo banner") };
  } catch (error) {
    return { success: false, error: "Failed to update promo banner" };
  }
}

export async function deletePromoBanner(id: number) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/promo-banners/${id}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

// Admin: every category at every depth, flat (each row carries its own
// `parent` id) - used to build the full tree view and the parent picker.
export async function getCategoryTree(): Promise<Category[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/categories/all/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn("[API] Category tree API unreachable:", error);
    return [];
  }
}

export async function sendSignupOtp(email: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/send-otp/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const result = await res.json();
    return {
      success: res.ok,
      message: result.message,
      error: result.error || (!res.ok ? "Failed to send verification code." : undefined),
    };
  } catch (error) {
    return { success: false, error: "Network error. Could not send verification code." };
  }
}

export async function verifyOtpAndRegister(data: {
  email: string;
  otp: string;
  password: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
}) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/verify-otp-register/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    return {
      success: res.ok,
      user: result.user,
      token: result.token || (result.user ? result.user.token : undefined),
      message: result.message,
      error: result.error || (!res.ok ? "Verification failed." : undefined),
    };
  } catch (error) {
    return { success: false, error: "Network error. Could not verify code." };
  }
}

export async function resendSignupOtp(email: string, purpose: string = "signup") {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/resend-otp/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, purpose }),
    });
    const result = await res.json();
    return {
      success: res.ok,
      message: result.message,
      error: result.error || (!res.ok ? "Failed to resend code." : undefined),
    };
  } catch (error) {
    return { success: false, error: "Network error. Could not resend code." };
  }
}

export async function registerCustomer(data: {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
}) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/register/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    return {
      success: res.ok,
      user: result.user,
      token: result.token || (result.user ? result.user.token : undefined),
      message: result.message,
      error: result.error || (result.email ? result.email[0] : undefined),
    };
  } catch (error) {
    return { success: false, error: "Registration failed. Server unreachable." };
  }
}


export async function loginUser(email: string, password: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
    const result = await res.json();
    return {
      success: res.ok,
      user: result.user,
      token: result.token || (result.user ? result.user.token : undefined),
      message: result.message,
      error: result.error,
    };
  } catch (error) {
    return { success: false, error: "Login failed. Server unreachable." };
  }
}

export async function googleLoginWithFirebaseToken(idToken: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/google/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ id_token: idToken }),
    });
    const result = await res.json();
    return {
      success: res.ok,
      created: Boolean(result.created),
      user: result.user,
      token: result.token || (result.user ? result.user.token : undefined),
      message: result.message,
      error: result.error || (!res.ok ? "Google sign-in failed." : undefined),
    };
  } catch (error) {
    return { success: false, error: "Google sign-in failed. Server unreachable." };
  }
}

export async function logoutUser() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/logout/`, {
      method: "POST",
      credentials: "include",
    });
    return await res.json();
  } catch (error) {
    return { message: "Logged out locally." };
  }
}

export async function changePassword(data: {
  current_password?: string;
  new_password?: string;
  confirm_password?: string;
  user_id?: number | string;
  email?: string;
}) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/change-password/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    return {
      success: res.ok,
      message: result.message || (res.ok ? "Password changed successfully!" : undefined),
      error: result.error || (result.detail ? String(result.detail) : undefined) || (!res.ok ? "Failed to change password." : undefined),
    };
  } catch (error) {
    return { success: false, error: "Network error. Could not connect to server." };
  }
}

export async function getCurrentUser() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/me/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return { authenticated: false, user: null };
    return await res.json();
  } catch (error) {
    return { authenticated: false, user: null };
  }
}

export async function searchProducts(query: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/?search=${encodeURIComponent(query)}`);
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.warn("[API] Product search failed:", error);
    return [];
  }
}

export async function getProductById(id: string): Promise<Product | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/${encodeURIComponent(id)}/`, {
      next: { revalidate: 30 },
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (error) {
    console.warn(`[API] Failed to fetch product ${id}:`, error);
  }
  return null;
}

export async function getProductsByIds(ids: (string | number)[]): Promise<Product[]> {
  if (!ids || ids.length === 0) return [];
  try {
    const cleanIds = ids.map((id) => String(id).trim()).filter(Boolean);
    if (cleanIds.length === 0) return [];
    const res = await fetch(`${getApiBaseUrl()}/products/?ids=${encodeURIComponent(cleanIds.join(","))}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
      if (Array.isArray(data.results)) return data.results;
    }
  } catch (error) {
    console.warn("[API] Failed to fetch products by ids:", error);
  }
  return [];
}

export async function getRelatedProducts(category?: string, excludeId?: string): Promise<Product[]> {
  try {
    const url = category
      ? `${getApiBaseUrl()}/products/?category=${encodeURIComponent(category)}`
      : `${getApiBaseUrl()}/products/`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (res.ok) {
      const data = await res.json();
      const rawList = Array.isArray(data) ? data : (Array.isArray(data?.results) ? data.results : []);
      if (rawList.length > 0) {
        const filtered = rawList.filter((p: Product) => p.id !== excludeId);
        const inStock = filtered.filter((p: Product) => (p.stock ?? 1) > 0);
        if (inStock.length >= 4) {
          return inStock.slice(0, 4);
        }
        return filtered.slice(0, 4);
      }
    }
  } catch (error) {
    console.warn("[API] Failed to fetch related products:", error);
  }
  return [];
}

// -------------------------------------------------------------
// Promotions App APIs
// -------------------------------------------------------------
export async function getPromotions() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/promotions/all/`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.warn("[API] Promotions API unreachable:", error);
    return null;
  }
}

// -------------------------------------------------------------
// Orders, Cart & Trust Perks APIs
// -------------------------------------------------------------
export async function getTrustPerks() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/orders/trust-perks/`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.warn("[API] Trust perks API unreachable:", error);
    return null;
  }
}

export async function getCart(sessionId: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/orders/cart/?session_id=${sessionId}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    return null;
  }
}

export async function addToCart(sessionId: string, productId: string, quantity = 1) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/orders/cart/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, productId, quantity }),
    });
    return await res.json();
  } catch (error) {
    return null;
  }
}

export async function toggleWishlist(sessionId: string, productId: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/orders/wishlist/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, productId }),
    });
    return await res.json();
  } catch (error) {
    return null;
  }
}

export async function trackOrder(orderNumber: string, email?: string) {
  try {
    let url = `${getApiBaseUrl()}/orders/track/?order_number=${encodeURIComponent(orderNumber)}`;
    if (email) url += `&email=${encodeURIComponent(email)}`;
    const res = await fetch(url);
    if (!res.ok) return { error: "Order not found" };
    return await res.json();
  } catch (error) {
    return { error: "Could not connect to tracking service" };
  }
}

// -------------------------------------------------------------
// Marketing & Content APIs
// -------------------------------------------------------------
export async function subscribeNewsletter(email: string, source = "footer_banner") {
  try {
    const res = await fetch(`${getApiBaseUrl()}/newsletter/subscribe/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, source }),
    });
    const data = await res.json();
    return {
      success: res.ok,
      message: data.message || data.error || "Subscription processed.",
    };
  } catch (error) {
    return { success: false, message: "Could not connect to server. Please try again." };
  }
}

export async function getNavLinks() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/nav-links/`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    return null;
  }
}

export async function getCustomerOrders(email?: string) {
  try {
    const headers = getAuthHeaders();
    // Primary secure session-bound endpoint (zero query parameter snooping risk)
    let res = await fetch(`${getApiBaseUrl()}/orders/mine/`, {
      headers,
      credentials: "include",
      cache: "no-store",
    });
    if (res.ok) {
      return await res.json();
    }

    // Fallback to /orders/list/
    let queryEmail = email;
    if (!queryEmail && typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("brickverse_auth_user");
        if (stored) {
          const u = JSON.parse(stored);
          if (u?.email && u?.role !== "admin") {
            queryEmail = u.email;
          }
        }
      } catch {}
    }
    const url = queryEmail
      ? `${getApiBaseUrl()}/orders/list/?email=${encodeURIComponent(queryEmail)}`
      : `${getApiBaseUrl()}/orders/list/`;
    res = await fetch(url, {
      headers,
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch orders:", error);
    return [];
  }
}

export async function getAllOrders() {
  try {
    const headers = getAuthHeaders();
    const res = await fetch(`${getApiBaseUrl()}/orders/list/`, {
      headers,
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch all orders:", error);
    return [];
  }
}

export async function updateOrderStatus(orderId: number | string, status: string, trackingNumber?: string) {
  try {
    const headers = getAuthHeaders();
    const res = await fetch(`${getApiBaseUrl()}/orders/${orderId}/`, {
      method: "PATCH",
      headers,
      credentials: "include",
      body: JSON.stringify({ status, ...(trackingNumber ? { tracking_number: trackingNumber } : {}) }),
    });
    const data = await res.json().catch(() => null);
    const errorMsg = data?.error || data?.detail || (!res.ok ? "Failed to update order" : undefined);
    return { success: res.ok, data, error: errorMsg };
  } catch (error) {
    return { success: false, error: "Failed to update order" };
  }
}

export async function updateOrderDetails(orderId: number | string, orderData: Record<string, any>) {
  try {
    const headers = getAuthHeaders();
    const res = await fetch(`${getApiBaseUrl()}/orders/${orderId}/`, {
      method: "PATCH",
      headers,
      credentials: "include",
      body: JSON.stringify(orderData),
    });
    const data = await res.json().catch(() => null);
    const errorMsg = data?.error || data?.detail || (!res.ok ? "Failed to update order" : undefined);
    return { success: res.ok, data, error: errorMsg };
  } catch (error) {
    return { success: false, error: "Failed to update order" };
  }
}

export async function deleteOrder(orderId: number | string) {
  try {
    const headers = getAuthHeaders();
    const res = await fetch(`${getApiBaseUrl()}/orders/${orderId}/`, {
      method: "DELETE",
      headers,
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function getAllProducts(params?: {
  category?: string;
  subcategory?: string;
  search?: string;
  all?: boolean;
  is_active?: string | boolean;
}) {
  try {
    let url = `${getApiBaseUrl()}/products/`;
    const queryParts = [];
    if (params?.category) queryParts.push(`category=${encodeURIComponent(params.category)}`);
    if (params?.subcategory) queryParts.push(`subcategory=${encodeURIComponent(params.subcategory)}`);
    if (params?.search) queryParts.push(`search=${encodeURIComponent(params.search)}`);
    if (params?.all) queryParts.push(`all=1`);
    if (params?.is_active !== undefined) queryParts.push(`is_active=${encodeURIComponent(String(params.is_active))}`);
    if (queryParts.length > 0) url += `?${queryParts.join("&")}`;

    const res = await fetch(url, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch all products:", error);
    return [];
  }
}

export async function toggleProductActive(id: string, is_active: boolean) {
  return updateProduct(id, { is_active });
}

export type ShopProductQuery = {
  category?: string;
  subcategory?: string;
  search?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  onSale?: boolean;
  deals?: boolean;
  productType?: string;
  sort?: string;
  seed?: string;
};

export type ShopProductPage = { results: Product[]; count: number; hasMore: boolean };

// One page of the shop grid. Filtering, sorting and paging all happen on the
// server, so the browser only ever holds the pages it has scrolled through.
export async function getProductsPage(
  query: ShopProductQuery,
  page: number,
  pageSize = 24,
  signal?: AbortSignal
): Promise<ShopProductPage> {
  const qs = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  if (query.category && query.category !== "all") qs.set("category", query.category);
  if (query.subcategory && query.subcategory !== "all") qs.set("subcategory", query.subcategory);
  if (query.search?.trim()) qs.set("search", query.search.trim());
  if (query.minPrice != null) qs.set("min_price", String(query.minPrice));
  if (query.maxPrice != null) qs.set("max_price", String(query.maxPrice));
  if (query.onSale) qs.set("on_sale", "1");
  if (query.deals) qs.set("deals", "true");
  if (query.productType) qs.set("product_type", query.productType);
  if (query.sort) qs.set("sort", query.sort);
  if (query.seed) qs.set("seed", query.seed);

  const res = await fetch(`${getApiBaseUrl()}/products/?${qs.toString()}`, { cache: "no-store", signal });
  if (!res.ok) throw new Error(`Products request failed (${res.status})`);
  const data = await res.json();
  return {
    results: Array.isArray(data.results) ? data.results : [],
    count: typeof data.count === "number" ? data.count : 0,
    hasMore: Boolean(data.hasMore),
  };
}


// DRF returns validation failures as {field: ["message"]}; flatten that so the
// admin sees why a save failed instead of a generic "check fields".
function describeApiError(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const parts = Object.entries(data as Record<string, unknown>).map(([field, msg]) => {
    const text = Array.isArray(msg) ? msg.join(" ") : String(msg);
    return field === "detail" || field === "error" ? text : `${field}: ${text}`;
  });
  return parts.length ? parts.join(" | ") : undefined;
}

export async function createProduct(productData: any) {
  try {
    const isFormData = typeof FormData !== "undefined" && productData instanceof FormData;
    const res = await fetch(`${getApiBaseUrl()}/products/`, {
      method: "POST",
      headers: getAuthHeaders(isFormData),
      credentials: "include",
      body: isFormData ? productData : JSON.stringify(productData),
    });
    const data = await res.json();
    return { success: res.ok, data, error: res.ok ? undefined : describeApiError(data) };
  } catch (error) {
    return { success: false, error: "Failed to create product" };
  }
}

export async function updateProduct(id: string, productData: any) {
  try {
    const isFormData = typeof FormData !== "undefined" && productData instanceof FormData;
    const res = await fetch(`${getApiBaseUrl()}/products/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: getAuthHeaders(isFormData),
      credentials: "include",
      body: isFormData ? productData : JSON.stringify(productData),
    });
    const data = await res.json();
    return { success: res.ok, data, error: res.ok ? undefined : describeApiError(data) };
  } catch (error) {
    return { success: false, error: "Failed to update product" };
  }
}


export async function deleteProduct(id: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/${encodeURIComponent(id)}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    if (res.ok) return { success: true };
    const data = await res.json().catch(() => null);
    return { success: false, error: describeApiError(data) };
  } catch (error) {
    return { success: false };
  }
}

export async function deleteProductGalleryImage(galleryId: number | string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/gallery/${galleryId}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function bulkDeleteProducts(ids: string[]) {
  if (!ids || ids.length === 0) return { success: true, count: 0 };
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/bulk-delete/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ ids }),
    });
    if (res.ok) {
      const data = await res.json();
      return { success: true, data };
    }
    // A 400 is a deliberate refusal (e.g. a product still used in a bundle):
    // report it instead of retrying one by one and claiming success.
    if (res.status === 400) {
      const data = await res.json().catch(() => null);
      return { success: false, error: describeApiError(data) };
    }
    // Fallback: parallel deleteProduct
    await Promise.all(ids.map((id) => deleteProduct(id)));
    return { success: true };
  } catch (error) {
    try {
      await Promise.all(ids.map((id) => deleteProduct(id)));
      return { success: true };
    } catch (e) {
      return { success: false, error: "Failed to bulk delete products" };
    }
  }
}

export async function createCategory(data: any) {
  try {
    const isFormData = typeof FormData !== "undefined" && data instanceof FormData;
    const res = await fetch(`${getApiBaseUrl()}/products/categories/`, {
      method: "POST",
      headers: getAuthHeaders(isFormData),
      credentials: "include",
      body: isFormData ? data : JSON.stringify(data),
    });
    const result = await res.json();
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to create category" };
  }
}

export async function updateCategory(id: string, data: any) {
  try {
    const isFormData = typeof FormData !== "undefined" && data instanceof FormData;
    const res = await fetch(`${getApiBaseUrl()}/products/categories/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: getAuthHeaders(isFormData),
      credentials: "include",
      body: isFormData ? data : JSON.stringify(data),
    });
    const result = await res.json();
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to update category" };
  }
}

export async function reorderMegaMenuCategories(ids: string[]) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/categories/mega-menu/reorder/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ ids }),
    });
    const result = await res.json().catch(() => null);
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to save mega menu order" };
  }
}

export async function reorderHomepageSections(ids: string[]) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/categories/homepage-sections/reorder/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ ids }),
    });
    const result = await res.json().catch(() => null);
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to save homepage sections" };
  }
}

export async function deleteCategory(id: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/categories/${encodeURIComponent(id)}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}


export async function getAllUsers(role?: string, search?: string) {
  try {
    let url = `${getApiBaseUrl()}/auth/all/`;
    const params = [];
    if (role && role !== "all") params.push(`role=${encodeURIComponent(role)}`);
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    if (params.length > 0) url += `?${params.join("&")}`;

    const res = await fetch(url, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch users:", error);
    return [];
  }
}

export async function updateUserRole(userId: number | string, role: string, extra?: { custom_role?: number | null; extra_permissions?: string[] }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/${userId}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ role, ...(extra || {}) }),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.error || data?.detail : undefined };
  } catch (error) {
    return { success: false, error: "Failed to update user role" };
  }
}

export async function getPermissionCatalog() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/permissions-catalog/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return { catalog: [], total_permissions: 0 };
    return await res.json();
  } catch {
    return { catalog: [], total_permissions: 0 };
  }
}

export async function getCustomRoles() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/roles/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createCustomRole(payload: { name: string; description?: string; permissions: string[]; is_active?: boolean }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/roles/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.error || data?.name?.[0] || data?.detail || "Failed to create role" : undefined };
  } catch {
    return { success: false, error: "Failed to create role" };
  }
}

export async function updateCustomRole(id: number | string, payload: { name?: string; description?: string; permissions?: string[]; is_active?: boolean }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/roles/${id}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.error || data?.detail || "Failed to update role" : undefined };
  } catch {
    return { success: false, error: "Failed to update role" };
  }
}

export async function deleteCustomRole(id: number | string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/roles/${id}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch {
    return { success: false };
  }
}

export async function getRoleInvites() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/invites/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createRoleInvite(payload: { email: string; custom_role?: number | null; permissions?: string[] }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/invites/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.error || data?.detail || "Failed to create invite" : undefined };
  } catch {
    return { success: false, error: "Failed to create invite" };
  }
}

export async function deleteRoleInvite(id: number | string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/invites/${id}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch {
    return { success: false };
  }
}

export async function validateRoleInvite(token: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/invites/validate/?token=${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.error || "Invalid invite" : undefined };
  } catch {
    return { success: false, error: "Network error" };
  }
}

export async function acceptRoleInvite(payload: { token: string; password?: string; first_name?: string; last_name?: string }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/invites/accept/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return {
      success: res.ok,
      user: data?.user,
      token: data?.token || data?.user?.token,
      message: data?.message,
      error: !res.ok ? data?.error || "Failed to accept invite" : undefined,
    };
  } catch {
    return { success: false, error: "Network error" };
  }
}

export async function createUser(userData: any) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/all/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(userData),
    });
    return { success: res.ok, data: await res.json() };
  } catch (error) {
    return { success: false };
  }
}

export async function deleteUser(userId: number | string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/${userId}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function getAdminStats(params?: {
  range?: string;
  start_date?: string;
  end_date?: string;
}) {
  try {
    const q = new URLSearchParams();
    if (params?.range) q.set("range", params.range);
    if (params?.start_date) q.set("start_date", params.start_date);
    if (params?.end_date) q.set("end_date", params.end_date);
    const qs = q.toString() ? `?${q.toString()}` : "";
    const res = await fetch(`${getApiBaseUrl()}/orders/admin-stats/${qs}`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch admin stats:", error);
    return null;
  }
}

export async function getAllCustomers() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/auth/customers/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch customers:", error);
    return [];
  }
}

export async function getStoreInfo() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/marketing/store-info/`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    return null;
  }
}

export async function createOrder(orderData: {
  first_name?: string;
  last_name?: string;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  city?: string;
  district?: string;
  address?: string;
  shipping_address?: string;
  total_amount: number;
  shipping_cost?: number;
  discount_amount?: number;
  discount?: number;
  manual_discount?: number;
  status?: string;
  carrier?: string;
  tracking_number?: string;
  order_number?: string;
  items: Array<{
    productId?: string | number;
    id?: string | number;
    product_id?: string | number;
    name?: string;
    product_name?: string;
    price: number;
    quantity: number;
    isPreorder?: boolean;
    deduct_stock?: boolean;
    image?: string;
  }>;
}) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/orders/list/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(orderData),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { success: false, error: err.error || err.detail || "Failed to create order" };
    }
    const data = await res.json();
    return { success: true, order: data };
  } catch (error) {
    console.warn("[API] Order placement network fallback:", error);
    return {
      success: true,
      order: {
        id: Date.now(),
        order_number: orderData.order_number || `KS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        ...orderData,
        status: orderData.status || "pending",
        created_at: new Date().toISOString(),
      },
    };
  }
}

// -------------------------------------------------------------
// Partner Stores App APIs
// -------------------------------------------------------------
export async function getAllStores(params?: { status?: string; search?: string }) {
  try {
    let url = `${getApiBaseUrl()}/stores/`;
    const q: string[] = [];
    if (params?.status && params.status !== "all") q.push(`status=${encodeURIComponent(params.status)}`);
    if (params?.search) q.push(`search=${encodeURIComponent(params.search)}`);
    if (q.length) url += `?${q.join("&")}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch stores:", error);
    return [];
  }
}

export async function getStoreById(id: number | string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${id}/`, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch store by id:", error);
    return null;
  }
}

export async function createStore(data: any) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(data),
    });
    const result = await res.json();
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to create store" };
  }
}

export async function updateStore(id: number | string, data: any) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${id}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(data),
    });
    const result = await res.json();
    return { success: res.ok, data: result };
  } catch (error) {
    return { success: false, error: "Failed to update store" };
  }
}

export async function deleteStore(id: number | string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${id}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function addStoreProduct(storeId: number | string, productId: string, qty: number) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${storeId}/add-product/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ productId, qty }),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? (data?.error || "Failed to add product") : undefined };
  } catch (error) {
    return { success: false, error: "Failed to add product" };
  }
}

export async function recordStoreSale(storeId: number | string, lineId: number, qty: number) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${storeId}/record-sale/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ lineId, qty }),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? (data?.error || "Failed to record sale") : undefined };
  } catch (error) {
    return { success: false, error: "Failed to record sale" };
  }
}

export async function recordStoreReturn(storeId: number | string, lineId: number, qty: number) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${storeId}/record-return/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ lineId, qty }),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? (data?.error || "Failed to record return") : undefined };
  } catch (error) {
    return { success: false, error: "Failed to record return" };
  }
}

export async function recordStorePayment(storeId: number | string, amount: number, paymentDate: string, note?: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${storeId}/payments/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, payment_date: paymentDate, note }),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? (data?.error || "Failed to record payment") : undefined };
  } catch (error) {
    return { success: false, error: "Failed to record payment" };
  }
}

export async function getStoreSettlement(storeId: number | string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/stores/${storeId}/settlement/`, { cache: "no-store" });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    return [];
  }
}

// -------------------------------------------------------------
// System Logs & Request Monitoring APIs
// -------------------------------------------------------------
export interface SystemLogItem {
  id: number | string;
  level: "INFO" | "WARNING" | "ERROR" | "CRITICAL" | "REQUEST";
  source: string;
  method?: string;
  path?: string;
  status_code?: number;
  ip_address?: string;
  user_agent?: string;
  duration_ms?: number;
  message: string;
  details?: Record<string, any>;
  traceback?: string;
  created_at: string;
}

export interface SystemLogsResponse {
  logs: SystemLogItem[];
  metrics: {
    total_logs: number;
    error_count: number;
    warning_count: number;
    request_count: number;
    avg_duration_ms: number;
    uptime_seconds: number;
    server_status: string;
    python_version: string;
    django_version: string;
  };
}

export async function getSystemLogs(params?: {
  level?: string;
  status_code?: string;
  method?: string;
  search?: string;
  limit?: number;
}): Promise<SystemLogsResponse> {
  try {
    const searchParams = new URLSearchParams();
    if (params?.level && params.level !== "all") searchParams.set("level", params.level);
    if (params?.status_code && params.status_code !== "all") searchParams.set("status_code", params.status_code);
    if (params?.method && params.method !== "all") searchParams.set("method", params.method);
    if (params?.search) searchParams.set("search", params.search);
    if (params?.limit) searchParams.set("limit", String(params.limit));

    const qs = searchParams.toString() ? `?${searchParams.toString()}` : "";
    const res = await fetch(`${getApiBaseUrl()}/logs/${qs}`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        logs: [],
        metrics: {
          total_logs: 0,
          error_count: 0,
          warning_count: 0,
          request_count: 0,
          avg_duration_ms: 0,
          uptime_seconds: 0,
          server_status: "Offline",
          python_version: "3.13",
          django_version: "5.1",
        },
      };
    }
    return await res.json();
  } catch (error) {
    return {
      logs: [],
      metrics: {
        total_logs: 0,
        error_count: 0,
        warning_count: 0,
        request_count: 0,
        avg_duration_ms: 0,
        uptime_seconds: 0,
        server_status: "Offline",
        python_version: "3.13",
        django_version: "5.1",
      },
    };
  }
}

export async function clearSystemLogs(): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/logs/clear/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, message: data?.message };
  } catch (error) {
    return { success: false, message: "Network connection error" };
  }
}

export async function generateTestLog(level: "INFO" | "WARNING" | "ERROR" = "INFO", message?: string): Promise<{ success: boolean }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/logs/test/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ level, message }),
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function getLogRetention(): Promise<{
  retention_days: number;
  is_auto_delete_enabled: boolean;
  last_cleaned_at?: string;
}> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/logs/retention/?_t=${Date.now()}`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return { retention_days: 1, is_auto_delete_enabled: true };
    return await res.json();
  } catch {
    return { retention_days: 1, is_auto_delete_enabled: true };
  }
}

export async function updateLogRetention(
  retention_days: number,
  is_auto_delete_enabled: boolean = true
): Promise<{ success: boolean; message?: string; pruned_count?: number }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/logs/retention/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ retention_days, is_auto_delete_enabled }),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, message: data?.message, pruned_count: data?.pruned_count };
  } catch {
    return { success: false, message: "Network connection error" };
  }
}

export async function pruneLogs(days?: number): Promise<{ success: boolean; deleted_count: number; message?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/logs/prune/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(days !== undefined ? { days } : {}),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, deleted_count: data?.deleted_count || 0, message: data?.message };
  } catch {
    return { success: false, deleted_count: 0, message: "Network error" };
  }
}

// -------------------------------------------------------------
// Blog App APIs
// -------------------------------------------------------------

function blogQueryString(params?: Record<string, string | number | undefined>): string {
  if (!params) return "";
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export async function getBlogPosts(params?: {
  category?: string;
  tag?: string;
  search?: string;
  page?: number;
}): Promise<BlogPostListResponse> {
  const empty: BlogPostListResponse = { count: 0, next: null, previous: null, results: [] };
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/posts/${blogQueryString(params)}`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return empty;
    const data = await res.json();
    if (Array.isArray(data)) return { count: data.length, next: null, previous: null, results: data };
    return {
      count: data?.count ?? 0,
      next: data?.next ?? null,
      previous: data?.previous ?? null,
      results: data?.results ?? [],
    };
  } catch (error) {
    console.warn("[API] Failed to fetch blog posts:", error);
    return empty;
  }
}

export async function getBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/posts/${encodeURIComponent(slug)}/`, {
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch blog post by slug:", error);
    return null;
  }
}

export async function getBlogCategories(): Promise<BlogCategoryRef[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/categories/`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : data?.results ?? [];
  } catch (error) {
    console.warn("[API] Failed to fetch blog categories:", error);
    return [];
  }
}

export async function getBlogTags(): Promise<BlogTagRef[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/tags/`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : data?.results ?? [];
  } catch (error) {
    console.warn("[API] Failed to fetch blog tags:", error);
    return [];
  }
}

export async function getBlogPostsAdmin(params?: {
  status?: string;
  search?: string;
  page?: number;
}): Promise<BlogPostListResponse> {
  const empty: BlogPostListResponse = { count: 0, next: null, previous: null, results: [] };
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/posts/${blogQueryString(params)}`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return empty;
    const data = await res.json();
    if (Array.isArray(data)) return { count: data.length, next: null, previous: null, results: data };
    return {
      count: data?.count ?? 0,
      next: data?.next ?? null,
      previous: data?.previous ?? null,
      results: data?.results ?? [],
    };
  } catch (error) {
    console.warn("[API] Failed to fetch admin blog posts:", error);
    return empty;
  }
}

export async function getBlogPostAdmin(id: string | number): Promise<BlogPost | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/posts/${encodeURIComponent(String(id))}/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.warn("[API] Failed to fetch admin blog post:", error);
    return null;
  }
}

// Isolated on purpose: this is the one place that decides how category/tag
// foreign keys are written to the backend. Nested read serializers return
// full objects (`category: {id, name, slug}`), but DRF writable nested FKs
// usually expect plain ids under a distinct key - if the backend agent's
// admin serializer expects a different key (e.g. plain `category` id instead
// of `category_id`), this is the only function that needs to change.
function toBlogPostWritePayload(draft: BlogPostDraft) {
  return {
    title: draft.title,
    slug: draft.slug,
    excerpt: draft.excerpt,
    featuredImage: draft.featuredImage || null,
    status: draft.status,
    categoryId: draft.categoryId || null,
    tagIds: draft.tagIds || [],
    blocks: (draft.blocks || []).map((b, index) => {
      const isRealId = b.id !== undefined && b.id !== null && !String(b.id).startsWith("tmp-");
      return {
        ...(isRealId ? { id: b.id } : {}),
        order: index,
        blockType: b.blockType,
        data: b.data,
      };
    }),
  };
}

export async function createBlogPost(draft: BlogPostDraft): Promise<{ success: boolean; data?: BlogPost; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/posts/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(toBlogPostWritePayload(draft)),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { success: false, error: data?.detail || data?.message || "Failed to create post" };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: "Failed to create post" };
  }
}

export async function updateBlogPost(
  id: string | number,
  draft: BlogPostDraft
): Promise<{ success: boolean; data?: BlogPost; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/posts/${encodeURIComponent(String(id))}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(toBlogPostWritePayload(draft)),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { success: false, error: data?.detail || data?.message || "Failed to update post" };
    return { success: true, data };
  } catch (error) {
    return { success: false, error: "Failed to update post" };
  }
}

export async function deleteBlogPost(id: string | number): Promise<{ success: boolean }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/posts/${encodeURIComponent(String(id))}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function getBlogCategoriesAdmin(): Promise<BlogCategoryRef[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/categories/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : data?.results ?? [];
  } catch (error) {
    console.warn("[API] Failed to fetch admin blog categories:", error);
    return [];
  }
}

export async function createBlogCategory(payload: { name: string; slug?: string }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/categories/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.detail || "Failed to create category" : undefined };
  } catch (error) {
    return { success: false, error: "Failed to create category" };
  }
}

export async function updateBlogCategory(id: string | number, payload: { name?: string; slug?: string }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/categories/${encodeURIComponent(String(id))}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.detail || "Failed to update category" : undefined };
  } catch (error) {
    return { success: false, error: "Failed to update category" };
  }
}

export async function deleteBlogCategory(id: string | number): Promise<{ success: boolean }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/categories/${encodeURIComponent(String(id))}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function getBlogTagsAdmin(): Promise<BlogTagRef[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/tags/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : data?.results ?? [];
  } catch (error) {
    console.warn("[API] Failed to fetch admin blog tags:", error);
    return [];
  }
}

export async function createBlogTag(payload: { name: string; slug?: string }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/tags/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.detail || "Failed to create tag" : undefined };
  } catch (error) {
    return { success: false, error: "Failed to create tag" };
  }
}

export async function updateBlogTag(id: string | number, payload: { name?: string; slug?: string }) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/tags/${encodeURIComponent(String(id))}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    return { success: res.ok, data, error: !res.ok ? data?.detail || "Failed to update tag" : undefined };
  } catch (error) {
    return { success: false, error: "Failed to update tag" };
  }
}

export async function deleteBlogTag(id: string | number): Promise<{ success: boolean }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/blog/admin/tags/${encodeURIComponent(String(id))}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error) {
    return { success: false };
  }
}

export async function uploadBlogMedia(file: File): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${getApiBaseUrl()}/blog/media/upload/`, {
      method: "POST",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: formData,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.url) return { success: false, error: data?.detail || "Failed to upload file" };
    return { success: true, url: data.url };
  } catch (error) {
    return { success: false, error: "Failed to upload file" };
  }
}

// -------------------------------------------------------------
// Marketing & Coupons APIs
// -------------------------------------------------------------
export interface Coupon {
  id: number;
  code: string;
  description: string;
  discount_type: "percentage" | "fixed";
  value: number | string;
  min_order_amount?: number | string | null;
  max_discount?: number | string | null;
  usage_limit?: number | string | null;
  per_user_limit?: number | string | null;
  times_used: number;
  start_date?: string | null;
  end_date?: string | null;
  is_active: boolean;
  is_valid?: boolean;
  status_text?: string;
  created_at?: string;
  updated_at?: string;
}

export async function getCoupons(params?: { search?: string; status?: string }): Promise<Coupon[]> {
  try {
    const query = new URLSearchParams();
    if (params?.search) query.set("search", params.search);
    if (params?.status) query.set("status", params.status);
    const qs = query.toString() ? `?${query.toString()}` : "";
    const res = await fetch(`${getApiBaseUrl()}/coupons/${qs}`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : data?.results ?? [];
  } catch (error) {
    console.warn("[API] Failed to fetch coupons:", error);
    return [];
  }
}

export async function createCoupon(payload: Partial<Coupon>): Promise<{ success: boolean; data?: Coupon; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/coupons/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      let errMsg = "Failed to create coupon";
      if (data) {
        if (typeof data === "string") errMsg = data;
        else if (data.code) errMsg = `Code error: ${Array.isArray(data.code) ? data.code.join(", ") : data.code}`;
        else if (data.detail) errMsg = data.detail;
        else errMsg = JSON.stringify(data);
      }
      return { success: false, error: errMsg };
    }
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to create coupon" };
  }
}

export async function updateCoupon(id: number | string, payload: Partial<Coupon>): Promise<{ success: boolean; data?: Coupon; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/coupons/${id}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      let errMsg = "Failed to update coupon";
      if (data) {
        if (typeof data === "string") errMsg = data;
        else if (data.code) errMsg = `Code error: ${Array.isArray(data.code) ? data.code.join(", ") : data.code}`;
        else if (data.detail) errMsg = data.detail;
        else errMsg = JSON.stringify(data);
      }
      return { success: false, error: errMsg };
    }
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to update coupon" };
  }
}

export async function deleteCoupon(id: number | string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/coupons/${id}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    return { success: res.ok };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to delete coupon" };
  }
}

export async function validateCoupon(code: string, subtotal: number): Promise<{
  valid: boolean;
  id?: number;
  code?: string;
  discount_type?: "percentage" | "fixed";
  value?: number;
  discount_amount?: number;
  min_order_amount?: number;
  max_discount?: number;
  message?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/coupons/validate/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      credentials: "include",
      body: JSON.stringify({ code, subtotal }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.valid) {
      return { valid: false, error: data?.error || data?.detail || "Invalid coupon code." };
    }
    return data;
  } catch (error: any) {
    return { valid: false, error: "Network error validating coupon." };
  }
}

// ----------------------------------------------------------------------
// EXPENSES API
// ----------------------------------------------------------------------

export type ExpenseCategoryType =
  | "SOCIAL_MEDIA_AD_COST"
  | "PACKAGING_MATERIAL"
  | "PR_AND_ADVERTISEMENT"
  | "TRANSPORT"
  | "OTHER_EXPENSE";

export interface Expense {
  id: number;
  expense_title: ExpenseCategoryType | string;
  expense_title_display?: string;
  amount: number | string;
  date: string;
  description?: string;
  created_by?: number | null;
  created_by_name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ExpenseSummary {
  total_expense: number;
  this_month_expense: number;
  total_count: number;
  filtered_expense?: number;
  filtered_count?: number;
  is_filtered?: boolean;
  start_date?: string | null;
  end_date?: string | null;
  category_breakdown: {
    category: string;
    label: string;
    total_amount: number;
    count: number;
  }[];
}

export async function getExpenses(params?: {
  category?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
}): Promise<Expense[]> {
  try {
    const query = new URLSearchParams();
    if (params?.category && params.category !== "all") query.set("category", params.category);
    if (params?.search) query.set("search", params.search);
    if (params?.start_date) query.set("start_date", params.start_date);
    if (params?.end_date) query.set("end_date", params.end_date);

    const queryString = query.toString() ? `?${query.toString()}` : "";
    const res = await fetch(`${getApiBaseUrl()}/expenses/${queryString}`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) throw new Error("Failed to fetch expenses");
    return await res.json();
  } catch (error) {
    console.error("getExpenses error:", error);
    return [];
  }
}

export async function getExpenseSummary(params?: {
  category?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
}): Promise<ExpenseSummary | null> {
  try {
    const query = new URLSearchParams();
    if (params?.category && params.category !== "all") query.set("category", params.category);
    if (params?.search) query.set("search", params.search);
    if (params?.start_date) query.set("start_date", params.start_date);
    if (params?.end_date) query.set("end_date", params.end_date);

    const queryString = query.toString() ? `?${query.toString()}` : "";
    const res = await fetch(`${getApiBaseUrl()}/expenses/summary/${queryString}`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    console.error("getExpenseSummary error:", error);
    return null;
  }
}

export async function getExpenseCategories(): Promise<{ value: string; label: string }[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/expenses/categories/`, {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (error) {
    console.error("getExpenseCategories error:", error);
    return [
      { value: "SOCIAL_MEDIA_AD_COST", label: "social media ad cost" },
      { value: "PACKAGING_MATERIAL", label: "packaging material" },
      { value: "PR_AND_ADVERTISEMENT", label: "pr and advertisement" },
      { value: "TRANSPORT", label: "transport" },
      { value: "OTHER_EXPENSE", label: "other expense" },
    ];
  }
}

export async function createExpense(
  data: Partial<Expense>
): Promise<{ success: boolean; data?: Expense; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/expenses/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json.error || (typeof json === 'object' ? Object.entries(json).map(([k, v]) => `${k}: ${v}`).join(', ') : JSON.stringify(json)) };
    }
    return { success: true, data: json };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to create expense" };
  }
}

export async function updateExpense(
  id: number | string,
  data: Partial<Expense>
): Promise<{ success: boolean; data?: Expense; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/expenses/${id}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json.error || (typeof json === 'object' ? Object.entries(json).map(([k, v]) => `${k}: ${v}`).join(', ') : JSON.stringify(json)) };
    }
    return { success: true, data: json };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to update expense" };
  }
}

export async function deleteExpense(
  id: number | string
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/expenses/${id}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    if (!res.ok) {
      return { success: false, error: "Failed to delete expense" };
    }
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to delete expense" };
  }
}

// ==========================================
// FIFO Lot / Batch Inventory API
// ==========================================

export interface ProductLotResponse {
  productId: string;
  productName: string;
  currentStock: number;
  currentTradePrice: string;
  currentRegularPrice: string;
  currentPrice: string;
  totalLotRemaining: number;
  activeLotId: number | null;
  activeLotNumber: string | null;
  lots: any[];
}

export async function getProductLots(productId: string): Promise<{ success: boolean; data?: ProductLotResponse; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/${productId}/lots/`, {
      method: "GET",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { success: false, error: err.error || "Failed to fetch lots" };
    }
    const data = await res.json();
    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to fetch lots" };
  }
}

export async function createProductLot(
  productId: string,
  payload: {
    lotNumber?: string;
    tradePrice: string;
    mrp: string;
    discountedPrice?: string;
    quantity: number;
    notes?: string;
  }
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/${productId}/lots/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: json.error || "Failed to create lot" };
    }
    return { success: true, data: json };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to create lot" };
  }
}

export async function initProductLotFromStock(productId: string): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/${productId}/lots/`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ action: "init_from_stock" }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: json.error || "Failed to initialize lot from stock" };
    }
    return { success: true, data: json };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to initialize lot" };
  }
}

export async function updateProductLot(
  lotId: number,
  payload: Partial<{
    lotNumber: string;
    tradePrice: string;
    mrp: string;
    discountedPrice: string;
    remainingQuantity: number;
    initialQuantity: number;
    isActive: boolean;
    notes: string;
  }>
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/lots/${lotId}/`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: json.error || "Failed to update lot" };
    }
    return { success: true, data: json };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to update lot" };
  }
}

export async function deleteProductLot(lotId: number): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/products/lots/${lotId}/`, {
      method: "DELETE",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    if (!res.ok && res.status !== 204) {
      const err = await res.json().catch(() => ({}));
      return { success: false, error: err.error || "Failed to delete lot" };
    }
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error?.message || "Failed to delete lot" };
  }
}




