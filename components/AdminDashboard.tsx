"use client";

import React, { useState, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { User, Category, Product } from "./productData";
import { CategoryGlyph } from "./CategoryRail";
import { useAuth } from "@/context/AuthContext";
import {
  getAdminStats,
  getAllProducts,
  toggleProductActive,
  createProduct,
  updateProduct,
  deleteProduct,
  deleteProductGalleryImage,
  bulkDeleteProducts,
  getMediaUrl,
  getCategories,
  getCategoryTree,
  reorderMegaMenuCategories,
  getAllOrders,
  updateOrderStatus,
  updateOrderDetails,
  deleteOrder,
  getAllUsers,
  updateUserRole,
  createUser,
  deleteUser,
  getAllStores,
  changePassword,
  getExpenseSummary,
  type ExpenseSummary,
} from "@/lib/api";
import {
  IconShield,
  IconStore,
  IconBag,
  IconUser,
  IconTruck,
  IconArrowRight,
  IconCheck,
  IconClose,
  IconSearch,
  IconStar,
  IconLogOut,
  IconDashboard,
  IconBox,
  IconOrders,
  IconUsers,
  IconPartnerStore,
  IconLayers,
  IconChevronDown,
  IconChevronRight,
  IconChevronLeft,
  IconPlus,
  IconEdit,
  IconTrash,
  IconRefresh,
  IconTrendingUp,
  IconTrendingDown,
  IconFolder,
  IconInfo,
  IconDollar,
  IconPhoto,
  IconArrowLeft,
  IconBell,
  IconMail,
  IconMoon,
  IconExternalLink,
  IconDownload,
  IconTarget,
  IconFilter,
  IconWallet,
  IconDots,
  IconTerminal,
  IconPalette,
  IconGripVertical,
  IconSettings,
  IconLock,
  IconKey,
  IconEye,
  IconEyeOff,
  IconMegaphone,
  IconTicket,
} from "./icons";
import PartnerStoresList from "./admin/PartnerStoresList";
import PartnerStoreDetail from "./admin/PartnerStoreDetail";
import PartnerStoreForm from "./admin/PartnerStoreForm";
import AdminLogsView from "./admin/AdminLogsView";
import CategoriesManager from "./admin/CategoriesManager";
import HeroSlidesManager from "./admin/HeroSlidesManager";
import PromoBannersManager from "./admin/PromoBannersManager";
import ProductLotModal from "./admin/ProductLotModal";
import HomepageSectionsManager from "./admin/HomepageSectionsManager";
import CategoryTreePicker, { findRootCategoryId } from "./admin/CategoryTreePicker";
import BlogPostsList from "./admin/BlogPostsList";
import BlogPostEditor from "./admin/BlogPostEditor";
import BlogTaxonomyManager from "./admin/BlogTaxonomyManager";
import RichTextEditor from "./admin/RichTextEditor";
import ProductBundleBuilder, { type BundleLine, parsePrice } from "./admin/ProductBundleBuilder";
import CouponsManager from "./admin/CouponsManager";
import CustomOrderPage from "./admin/CustomOrderPage";
import ExpensesManager from "./admin/ExpensesManager";
import EventsManager, { type StoreEvent } from "./admin/EventsManager";
import EventDetail from "./admin/EventDetail";
import RoleManager from "./admin/RoleManager";
import { hasPerm, hasAnyPerm, type CustomRole } from "@/lib/permissions";
import { getCustomRoles } from "@/lib/api";
import { printOrderInvoice } from "@/lib/invoice";

interface AdminDashboardProps {
  user: User;
  initialNav?: ActiveNav;
  initialOrderId?: string;
  initialStoreId?: string;
  initialBlogPostId?: string;
}

type ActiveNav =
  | "dashboard"
  | "products-all"
  | "products-form"
  | "products-taxonomy"
  | "appearance-mega-menu"
  | "appearance-hero-slides"
  | "appearance-homepage-sections"
  | "appearance-promo-banners"
  | "marketing-coupons"
  | "orders-all"
  | "orders-single"
  | "orders-custom"
  | "users-all"
  | "roles-manage"
  | "stores-all"
  | "stores-single"
  | "stores-form"
  | "blog-all"
  | "blog-form"
  | "blog-taxonomy"
  | "expenses-all"
  | "events"
  | "settings-password"
  | "logs";

const narrowScreenQuery = "(max-width: 639px)";

function subscribeToNarrowScreen(onChange: () => void) {
  const media = window.matchMedia(narrowScreenQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export default function AdminDashboard({ user, initialNav, initialOrderId, initialStoreId, initialBlogPostId }: AdminDashboardProps) {
  const { logout } = useAuth();
  const pathname = usePathname();
  const eventOrdersRoute = pathname.match(/^\/admin\/events\/orders(?:\/(\d+))?\/?$/);
  const eventDetailId = eventOrdersRoute
    ? eventOrdersRoute[1]
    : pathname.match(/^\/admin\/events\/([^/]+)\/?$/)?.[1];
  const [selectedEvent, setSelectedEvent] = useState<StoreEvent | null>(null);

  // Dynamic user display name & avatar resolution (First Name, Last Name, Avatar initial)
  const userFullName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    user?.first_name?.trim() ||
    (user?.email ? user.email.split("@")[0] : "Admin");

  const userFirstName =
    user?.first_name?.trim() ||
    (userFullName ? userFullName.split(" ")[0] : "Admin");

  const avatarInitial = (
    user?.first_name?.trim()?.[0] ||
    user?.last_name?.trim()?.[0] ||
    user?.email?.trim()?.[0] ||
    "A"
  ).toUpperCase();

  // Navigation State - initialized from prop or URL
  const [activeNav, setActiveNav] = useState<ActiveNav>(initialNav || "dashboard");
  const [sidebarPreference, setSidebarCollapsed] = useState<boolean | null>(null);
  const narrowScreen = useSyncExternalStore(
    subscribeToNarrowScreen, () => window.matchMedia(narrowScreenQuery).matches, () => false,
  );
  const sidebarCollapsed = sidebarPreference ?? (activeNav === "events" && narrowScreen);
  const [productsMenuOpen, setProductsMenuOpen] = useState(initialNav ? initialNav.startsWith("products") : false);
  const [appearanceMenuOpen, setAppearanceMenuOpen] = useState(initialNav ? initialNav.startsWith("appearance") : false);
  const [marketingMenuOpen, setMarketingMenuOpen] = useState(initialNav ? initialNav.startsWith("marketing") : false);
  const [ordersMenuOpen, setOrdersMenuOpen] = useState(initialNav ? initialNav.startsWith("orders") : false);
  const [usersMenuOpen, setUsersMenuOpen] = useState(initialNav ? initialNav.startsWith("users") : false);
  const [storesMenuOpen, setStoresMenuOpen] = useState(initialNav ? initialNav.startsWith("stores") : false);
  const [blogMenuOpen, setBlogMenuOpen] = useState(initialNav ? initialNav.startsWith("blog") : false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(initialNav ? initialNav.startsWith("settings") : false);
  const [currentStoreId, setCurrentStoreId] = useState<string | undefined>(initialStoreId);
  const [editingBlogPostId, setEditingBlogPostId] = useState<string | number | undefined>(undefined);

  // Profile Dropdown Popover
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  // Close profile dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    if (profileDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [profileDropdownOpen]);

  // Sidebar bottom profile card's own menu (Log out lives here now)
  const [sidebarProfileMenuOpen, setSidebarProfileMenuOpen] = useState(false);
  const sidebarProfileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (sidebarProfileMenuRef.current && !sidebarProfileMenuRef.current.contains(e.target as Node)) {
        setSidebarProfileMenuOpen(false);
      }
    };
    if (sidebarProfileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [sidebarProfileMenuOpen]);

  // URL Slug mapping for Admin routing
  const navToUrlMap: Record<ActiveNav, string> = {
    "dashboard": "/admin",
    "products-all": "/admin/products",
    "products-form": "/admin/products/new",
    "products-taxonomy": "/admin/products/taxonomy",
    "appearance-mega-menu": "/admin/appearance/mega-menu",
    "appearance-hero-slides": "/admin/appearance/hero-slides",
    "appearance-homepage-sections": "/admin/appearance/homepage-sections",
    "appearance-promo-banners": "/admin/appearance/promo-banners",
    "marketing-coupons": "/admin/marketing/coupons",
    "orders-all": "/admin/orders",
    "orders-single": "/admin/orders",
    "orders-custom": "/admin/custom-order",
    "users-all": "/admin/users",
    "roles-manage": "/admin/roles",
    "stores-all": "/admin/stores",
    "stores-form": "/admin/stores/new",
    "stores-single": "/admin/stores",
    "blog-all": "/admin/blog",
    "blog-form": "/admin/blog/new",
    "blog-taxonomy": "/admin/blog/taxonomy",
    "expenses-all": "/admin/expenses",
    events: "/admin/events",
    "settings-password": "/admin/settings/password",
    "logs": "/admin/logs",
  };

  const navigateTo = (nav: ActiveNav, customUrl?: string) => {
    setActiveNav(nav);
    if (nav.startsWith("products")) setProductsMenuOpen(true);
    if (nav.startsWith("appearance")) setAppearanceMenuOpen(true);
    if (nav.startsWith("marketing")) setMarketingMenuOpen(true);
    if (nav.startsWith("orders")) setOrdersMenuOpen(true);
    if (nav.startsWith("users")) setUsersMenuOpen(true);
    if (nav.startsWith("stores")) setStoresMenuOpen(true);
    if (nav.startsWith("blog")) setBlogMenuOpen(true);
    if (nav.startsWith("settings")) setSettingsMenuOpen(true);
    if (nav !== "blog-form") setEditingBlogPostId(undefined);
    const targetUrl = customUrl || navToUrlMap[nav] || "/admin";
    if (typeof window !== "undefined" && window.location.pathname !== targetUrl) {
      window.history.pushState(null, "", targetUrl);
    }
  };

  useEffect(() => {
    if (initialNav) {
      setActiveNav(initialNav);
      if (initialNav.startsWith("products")) setProductsMenuOpen(true);
      if (initialNav.startsWith("appearance")) setAppearanceMenuOpen(true);
      if (initialNav.startsWith("marketing")) setMarketingMenuOpen(true);
      if (initialNav.startsWith("orders")) setOrdersMenuOpen(true);
      if (initialNav.startsWith("users")) setUsersMenuOpen(true);
      if (initialNav.startsWith("stores")) setStoresMenuOpen(true);
      if (initialNav.startsWith("blog")) setBlogMenuOpen(true);
      if (initialNav.startsWith("settings")) setSettingsMenuOpen(true);
    }
  }, [initialNav]);

  useEffect(() => {
    if (initialStoreId) {
      setCurrentStoreId(initialStoreId);
    }
  }, [initialStoreId]);

  useEffect(() => {
    if (initialBlogPostId) {
      setEditingBlogPostId(initialBlogPostId);
    }
  }, [initialBlogPostId]);

  // Handle browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (/^\/admin\/events(?:\/|$)/.test(path)) {
        setActiveNav("events");
      } else if (path.includes("/products/new") || path.includes("/products/edit")) {
        setActiveNav("products-form");
        setProductsMenuOpen(true);
      } else if (path.includes("/products/taxonomy")) {
        setActiveNav("products-taxonomy");
        setProductsMenuOpen(true);
      } else if (path.includes("/appearance/hero-slides")) {
        setActiveNav("appearance-hero-slides");
        setAppearanceMenuOpen(true);
      } else if (path.includes("/appearance/homepage-sections")) {
        setActiveNav("appearance-homepage-sections");
        setAppearanceMenuOpen(true);
      } else if (path.includes("/appearance/promo-banners") || path.includes("/appearance/promo-banner")) {
        setActiveNav("appearance-promo-banners");
        setAppearanceMenuOpen(true);
      } else if (path.includes("/appearance/mega-menu")) {
        setActiveNav("appearance-mega-menu");
        setAppearanceMenuOpen(true);
      } else if (path.includes("/marketing") || path.includes("/coupons")) {
        setActiveNav("marketing-coupons");
        setMarketingMenuOpen(true);
      } else if (path.includes("/products")) {
        setActiveNav("products-all");
        setProductsMenuOpen(true);
      } else if (path.includes("/custom-order") || path.includes("/orders/custom") || path.includes("/orders/new")) {
        setActiveNav("orders-custom");
        setOrdersMenuOpen(true);
      } else if (path.includes("/orders/") && path.split("/orders/")[1]) {
        setActiveNav("orders-single");
        setOrdersMenuOpen(true);
      } else if (path.includes("/orders")) {
        setActiveNav("orders-all");
        setOrdersMenuOpen(true);
      } else if (path.includes("/users")) {
        setActiveNav("users-all");
        setUsersMenuOpen(true);
      } else if (path.includes("/stores/new")) {
        setActiveNav("stores-form");
        setStoresMenuOpen(true);
      } else if (path.includes("/stores/") && path.split("/stores/")[1]) {
        setActiveNav("stores-single");
        setCurrentStoreId(path.split("/stores/")[1]);
        setStoresMenuOpen(true);
      } else if (path.includes("/stores")) {
        setActiveNav("stores-all");
        setStoresMenuOpen(true);
      } else if (path.includes("/expenses")) {
        setActiveNav("expenses-all");
      } else if (path.includes("/logs")) {
        setActiveNav("logs");
      } else if (path.includes("/blog/new") || path.includes("/blog/edit")) {
        setActiveNav("blog-form");
        setBlogMenuOpen(true);
      } else if (path.includes("/blog/taxonomy")) {
        setActiveNav("blog-taxonomy");
        setBlogMenuOpen(true);
      } else if (path.includes("/blog")) {
        setActiveNav("blog-all");
        setBlogMenuOpen(true);
      } else if (path.includes("/settings/password") || path.includes("/settings")) {
        setActiveNav("settings-password");
        setSettingsMenuOpen(true);
      } else if (path.includes("/admin") || path.includes("/admin")) {
        setActiveNav("dashboard");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Live Time clock
  const [timeString, setTimeString] = useState("");
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeString(
        now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Data States
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statsData, setStatsData] = useState<any>(null);
  const [expenseSummary, setExpenseSummary] = useState<ExpenseSummary | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryTree, setCategoryTree] = useState<Category[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // -------------------------------------------------------------
  // Dashboard Date Range Filter State
  // Default: 'this_month' (Current Month as requested)
  // Presets: 'this_month' | 'today' | 'last_7_days' | 'last_30_days' | 'this_year' | 'all_time' | 'custom'
  // -------------------------------------------------------------
  const [dashboardDateRange, setDashboardDateRange] = useState<string>("this_month");
  const [customRangeStart, setCustomRangeStart] = useState<string>("");
  const [customRangeEnd, setCustomRangeEnd] = useState<string>("");
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const dateFilterRef = useRef<HTMLDivElement | null>(null);

  // Close date filter dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dateFilterRef.current && !dateFilterRef.current.contains(event.target as Node)) {
        setDateFilterOpen(false);
      }
    }
    if (dateFilterOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dateFilterOpen]);

  // Filter & Search states
  const [searchGlobal, setSearchGlobal] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("all");
  const [productStatusFilter, setProductStatusFilter] = useState("all");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [userRoleFilter, setUserRoleFilter] = useState("all");

  // Product List Pagination & Bulk Delete States
  const [productPage, setProductPage] = useState(1);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const PRODUCTS_PER_PAGE = 20;

  // Order List Pagination States
  const [orderPage, setOrderPage] = useState(1);
  const ORDERS_PER_PAGE = 20;

  // Modals & Action Drawers
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [updatingOrderIds, setUpdatingOrderIds] = useState<Record<string | number, boolean>>({});
  const [copiedTracking, setCopiedTracking] = useState(false);

  // Order In-Place Editing States
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [changingItemIndex, setChangingItemIndex] = useState<number | null>(null);
  const [orderProductSearchQuery, setOrderProductSearchQuery] = useState("");
  const [isAddProductPickerOpen, setIsAddProductPickerOpen] = useState(false);
  const [editOrderForm, setEditOrderForm] = useState<any>({
    id: null,
    customer_name: "",
    customer_email: "",
    customer_phone: "",
    shipping_address: "",
    status: "pending",
    tracking_number: "",
    carrier: "Steadfast Courier",
    shipping_cost: 60,
    total_amount: 0,
    items: [],
  });

  const initOrderEditForm = (order: any) => {
    if (!order) return;
    setChangingItemIndex(null);
    setOrderProductSearchQuery("");
    setIsAddProductPickerOpen(false);

    // Refresh products catalog in background to get latest real-time stock
    getAllProducts({ all: true }).then((prods) => {
      if (prods && Array.isArray(prods)) setProducts(prods);
    }).catch(() => {});

    const rawItems = Array.isArray(order.items) && order.items.length > 0 ? order.items : [];
    const items = rawItems.map((it: any) => {
      const pId = it.productId || it.product_id || (typeof it.product === "object" ? it.product?.id : it.product);
      const matched = products.find(
        (p) => String(p.id) === String(pId) || p.name.trim().toLowerCase() === String(it.product_name || "").trim().toLowerCase()
      );

      const itemQty = Number(it.quantity || 1);
      const rawTP = it.trade_price || it.tradePrice || matched?.tradePrice || (matched as any)?.trade_price || "";
      return {
        id: it.id,
        productId: matched ? String(matched.id) : (pId ? String(pId) : undefined),
        product: matched ? String(matched.id) : (pId ? String(pId) : undefined),
        product_name: it.product_name || matched?.name || "Item",
        quantity: itemQty,
        originalQuantity: itemQty,
        price: Number(it.price || 0),
        trade_price: rawTP,
        tradePrice: rawTP,
        image: it.image || it.product_image || matched?.image || (matched?.image_file ? String(matched.image_file) : "") || "",
        sku: it.sku || matched?.sku || "",
        stock: matched?.stock ?? 0,
        lotId: it.lotId || it.lot_id,
        lotNumber: it.lotNumber || it.lot_number || "",
      };
    });

    const subtotal = items.reduce((acc: number, item: any) => acc + (Number(item.price || 0) * (item.quantity || 1)), 0);
    const shipping = typeof order.shipping_cost === "number" || typeof order.shipping_fee === "number" || typeof order.delivery_charge === "number"
      ? Number(order.shipping_cost ?? order.shipping_fee ?? order.delivery_charge ?? 0)
      : 60;
    const total = Number(order.total_amount) > 0 ? Number(order.total_amount) : (subtotal + shipping);

    setEditOrderForm({
      id: order.id || order.order_number,
      customer_name: order.customer_name || "",
      customer_email: order.customer_email || "",
      customer_phone: order.customer_phone || "",
      shipping_address: order.shipping_address || "",
      status: order.status || "pending",
      tracking_number: order.tracking_number || "",
      carrier: order.carrier || "Steadfast Courier",
      shipping_cost: shipping,
      total_amount: total,
      items: items.length > 0 ? items : [
        {
          id: undefined,
          product_name: "Item 1",
          quantity: 1,
          price: total,
        }
      ],
    });
  };

  const orderEditFilteredProducts = useMemo(() => {
    if (!orderProductSearchQuery.trim()) return products.slice(0, 30);
    const q = orderProductSearchQuery.toLowerCase().trim();
    return products.filter((p) => {
      const nameMatch = p.name.toLowerCase().includes(q);
      const skuMatch = p.sku && p.sku.toLowerCase().includes(q);
      const catMatch = typeof p.category === "string" && p.category.toLowerCase().includes(q);
      return nameMatch || skuMatch || catMatch;
    }).slice(0, 30);
  }, [products, orderProductSearchQuery]);

  const handleSelectProductForItem = (p: Product, itIdx: number) => {
    const stockVal = typeof p.stock === "number" ? p.stock : 0;
    if (stockVal <= 0) {
      showToast(`⚠️ "${p.name}" is out of stock in the store. Please restock or add a new batch/lot first.`);
      return;
    }

    const rawPrice = parseFloat(
      String(p.discountedPrice || p.price || "0").replace(/[^\d.]/g, "")
    ) || 0;

    setEditOrderForm((prev: any) => {
      const updated = [...prev.items];
      updated[itIdx] = {
        ...updated[itIdx],
        productId: String(p.id),
        product: String(p.id),
        product_name: p.name,
        price: rawPrice,
        trade_price: p.tradePrice || (p as any).trade_price || "",
        tradePrice: p.tradePrice || (p as any).trade_price || "",
        image: p.image || (p.image_file ? String(p.image_file) : ""),
        sku: p.sku || "",
        stock: stockVal,
        originalQuantity: 0,
        lotNumber: "",
      };
      const sub = updated.reduce(
        (acc: number, itm: any) => acc + (Number(itm.price || 0) * (Number(itm.quantity) || 1)),
        0
      );
      const ship = Number(prev.shipping_cost) || 0;
      return { ...prev, items: updated, total_amount: Math.round(sub + ship) };
    });

    setChangingItemIndex(null);
    setOrderProductSearchQuery("");
  };

  const handleAddProductToOrder = (p: Product) => {
    const stockVal = typeof p.stock === "number" ? p.stock : 0;
    if (stockVal <= 0) {
      showToast(`⚠️ "${p.name}" is out of stock in the store. Please restock or add a new batch/lot first.`);
      return;
    }

    const rawPrice = parseFloat(
      String(p.discountedPrice || p.price || "0").replace(/[^\d.]/g, "")
    ) || 0;

    setEditOrderForm((prev: any) => {
      const updatedItems = [
        ...prev.items,
        {
          id: undefined,
          productId: String(p.id),
          product: String(p.id),
          product_name: p.name,
          quantity: 1,
          originalQuantity: 0,
          price: rawPrice,
          trade_price: p.tradePrice || (p as any).trade_price || "",
          tradePrice: p.tradePrice || (p as any).trade_price || "",
          image: p.image || (p.image_file ? String(p.image_file) : ""),
          sku: p.sku || "",
          stock: stockVal,
          lotNumber: "",
        },
      ];
      const sub = updatedItems.reduce(
        (acc: number, it: any) => acc + (Number(it.price || 0) * (Number(it.quantity) || 1)),
        0
      );
      const ship = Number(prev.shipping_cost) || 0;
      return {
        ...prev,
        items: updatedItems,
        total_amount: Math.round(sub + ship),
      };
    });

    setIsAddProductPickerOpen(false);
    setOrderProductSearchQuery("");
  };
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [formCategory, setFormCategory] = useState<string>("figures");
  const [submittingProduct, setSubmittingProduct] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<any | null>(null);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newUserRole, setNewUserRole] = useState<"customer" | "staff" | "admin">("customer");
  const [newUserCustomRoleId, setNewUserCustomRoleId] = useState<string>("");
  const [customRolesList, setCustomRolesList] = useState<CustomRole[]>([]);

  // Homepage Mega Menu (Appearance) State
  const [megaMenuSelection, setMegaMenuSelection] = useState<string[]>([]);
  const [megaMenuDragIndex, setMegaMenuDragIndex] = useState<number | null>(null);
  const [savingMegaMenu, setSavingMegaMenu] = useState(false);

  // Local File Upload States
  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [primaryPreviewUrl, setPrimaryPreviewUrl] = useState<string | null>(null);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryPreviewUrls, setGalleryPreviewUrls] = useState<string[]>([]);
  const [existingGalleryImages, setExistingGalleryImages] = useState<any[]>([]);
  const [deletedGalleryImageIds, setDeletedGalleryImageIds] = useState<(number | string)[]>([]);

  // Product Form dynamic states
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formSku, setFormSku] = useState("");
  const [formRegularPrice, setFormRegularPrice] = useState("");
  const [formDiscountedPrice, setFormDiscountedPrice] = useState("");
  const [formTradePrice, setFormTradePrice] = useState("");
  const [formStock, setFormStock] = useState<number | "">("");
  const [formProductType, setFormProductType] = useState<"simple" | "grouped">("simple");
  const [formGroupItems, setFormGroupItems] = useState<BundleLine[]>([]);
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [lotModalProduct, setLotModalProduct] = useState<Product | null>(null);

  // Change Password Form State
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdNew, setPwdNew] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submittingPassword, setSubmittingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!pwdCurrent.trim()) {
      setPasswordFeedback({ type: "error", message: "Please enter your current password." });
      return;
    }
    if (!pwdNew || pwdNew.length < 6) {
      setPasswordFeedback({ type: "error", message: "New password must be at least 6 characters long." });
      return;
    }
    if (pwdNew !== pwdConfirm) {
      setPasswordFeedback({ type: "error", message: "New password confirmation does not match. Please verify both fields." });
      return;
    }

    setSubmittingPassword(true);
    try {
      const res = await changePassword({
        current_password: pwdCurrent,
        new_password: pwdNew,
        confirm_password: pwdConfirm,
        user_id: user?.id,
        email: user?.email,
      });

      if (res.success) {
        setPasswordFeedback({ type: "success", message: res.message || "✓ Password updated successfully!" });
        showToast("✓ Password changed successfully!");
        setPwdCurrent("");
        setPwdNew("");
        setPwdConfirm("");
      } else {
        setPasswordFeedback({ type: "error", message: res.error || "Failed to update password." });
      }
    } catch (err) {
      setPasswordFeedback({ type: "error", message: "An unexpected error occurred. Please try again." });
    } finally {
      setSubmittingPassword(false);
    }
  };

  const generateSlug = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  const generateRandomSku = (baseName?: string) => {
    const prefix = baseName
      ? baseName.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "KS"
      : "KS";
    const rand = Math.floor(10000 + Math.random() * 90000);
    return `KS-${prefix}-${rand}`;
  };

  const calculatedDiscountPercent = useMemo(() => {
    const reg = parseFloat(formRegularPrice.replace(/[^\d.]/g, ""));
    const disc = parseFloat(formDiscountedPrice.replace(/[^\d.]/g, ""));
    if (reg > 0 && disc > 0 && reg > disc) {
      return Math.round(((reg - disc) / reg) * 100);
    }
    return 0;
  }, [formRegularPrice, formDiscountedPrice]);

  // Trade Price (TP) auto-calculation for grouped bundle products
  const calculatedGroupTradePrice = useMemo(() => {
    if (formProductType !== "grouped" || formGroupItems.length === 0) return 0;
    const byId = new Map(products.map((p) => [p.id, p]));
    return formGroupItems.reduce((sum, item) => {
      const child = byId.get(item.childId);
      const tp = parsePrice(child?.tradePrice || (child as any)?.trade_price);
      return sum + tp * item.quantity;
    }, 0);
  }, [formProductType, formGroupItems, products]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const getOrderNetIncome = (order: any): { netIncome: number; totalTP: number; totalSelling: number } => {
    if (!order || String(order.status || "").toLowerCase() === "cancelled") {
      return { netIncome: 0, totalTP: 0, totalSelling: 0 };
    }

    // If already computed by authoritative backend serializer
    if (typeof order.netIncome === "number" || typeof order.net_income === "number") {
      const net = Number(order.netIncome ?? order.net_income ?? 0);
      const tp = Number(order.total_tp ?? order.totalTp ?? 0);
      const tot = Number(order.total_amount ?? 0);
      return { netIncome: net, totalTP: tp, totalSelling: tot };
    }

    // Calculate line-by-line across all products and lots
    const items = Array.isArray(order.items) ? order.items : [];
    let totalSelling = 0;
    let totalTP = 0;

    for (const it of items) {
      const sellPrice = Number(it.price || 0);
      const qty = Math.max(1, Number(it.quantity || 1));

      const rawTP = it.tradePrice || it.trade_price || it.tradePriceVal || "";
      const cleanTP = String(rawTP).replace(/[^0-9.]/g, "");
      const tp = parseFloat(cleanTP) || 0;

      totalSelling += sellPrice * qty;
      totalTP += tp * qty;
    }

    const discount = Number(order.discount || order.discount_amount || 0);
    const netIncome = Math.round((totalSelling - totalTP - discount) * 100) / 100;
    return {
      netIncome,
      totalTP: Math.round(totalTP * 100) / 100,
      totalSelling: Math.round(totalSelling * 100) / 100,
    };
  };

  const formatOrderDate = (dateStr?: string) => {
    if (!dateStr) return { date: "—", time: "" };
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return { date: dateStr, time: "" };
      const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
      return { date, time };
    } catch {
      return { date: dateStr, time: "" };
    }
  };

  const formatOrderRelativeTime = (dateStr?: string) => {
    if (!dateStr) return "";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return "";
      const diffSecs = Math.floor((Date.now() - d.getTime()) / 1000);
      if (diffSecs < 0) return "Just now";
      if (diffSecs < 60) return "Just now";
      if (diffSecs < 3600) return `${Math.floor(diffSecs / 60)} min ago`;
      if (diffSecs < 86400) {
        const hours = Math.floor(diffSecs / 3600);
        return `${hours} hour${hours > 1 ? "s" : ""} ago`;
      }
      if (diffSecs < 604800) {
        const days = Math.floor(diffSecs / 86400);
        return `${days} day${days > 1 ? "s" : ""} ago`;
      }
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  const getOrderAvatarBg = (initial: string) => {
    const charCode = initial.charCodeAt(0) || 0;
    const colors = [
      "bg-[#EFE9FF] text-[#7B5CFF]",
      "bg-[#FFF1F4] text-[#FF4D6D]",
      "bg-[#E3F0FF] text-[#3B82F6]",
      "bg-[#E7F8F0] text-[#2ECC8F]",
      "bg-[#FFF4D6] text-[#C08A00]",
    ];
    return colors[charCode % colors.length];
  };

  const copyTracking = (tracking: string) => {
    if (!tracking) return;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(tracking);
      setCopiedTracking(true);
      setTimeout(() => setCopiedTracking(false), 2000);
    }
  };

  // Fetch stores separately or refresh them
  const fetchStoresData = async () => {
    setLoadingStores(true);
    try {
      const strs = await getAllStores();
      if (strs && Array.isArray(strs)) setStores(strs);
    } catch (err) {
      console.error("Failed fetching partner stores:", err);
    } finally {
      setLoadingStores(false);
    }
  };

  // Fetch all live backend data
  const fetchData = async () => {
    setRefreshing(true);
    getExpenseSummary().then((exp) => {
      if (exp) setExpenseSummary(exp);
    }).catch(() => {});

    try {
      const [prods, cats, tree, ords, usrs, strs, exp] = await Promise.all([
        getAllProducts({ all: true }),
        getCategories(),
        getCategoryTree(),
        getAllOrders(),
        getAllUsers(),
        getAllStores(),
        getExpenseSummary(),
      ]);
      if (prods && Array.isArray(prods)) setProducts(prods);
      if (cats && Array.isArray(cats)) setCategories(cats);
      if (tree && Array.isArray(tree)) setCategoryTree(tree);
      if (ords && Array.isArray(ords)) setOrders(ords);
      if (usrs && Array.isArray(usrs)) setUsersList(usrs);
      if (strs && Array.isArray(strs)) setStores(strs);
      if (exp) setExpenseSummary(exp);
    } catch (err) {
      console.error("Failed fetching admin data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Seed the mega menu draft selection once categories have actually loaded
  // for this visit to the tab. Waiting on categories.length (not just
  // activeNav) matters: fetchData() is async, so navigating straight to
  // this tab on page load could otherwise seed the draft from a still-empty
  // categories array, show "In Mega Menu (0)", and - if Save is then
  // clicked - wipe show_in_mega_menu to false for every real category.
  const megaMenuSeededRef = useRef(false);
  useEffect(() => {
    if (activeNav !== "appearance-mega-menu") {
      megaMenuSeededRef.current = false;
      return;
    }
    if (megaMenuSeededRef.current || categories.length === 0) return;
    const inMenu = categories
      .filter((c) => c.show_in_mega_menu !== false)
      .sort((a, b) => (a.mega_menu_order ?? 0) - (b.mega_menu_order ?? 0))
      .map((c) => c.id);
    setMegaMenuSelection(inMenu);
    megaMenuSeededRef.current = true;
  }, [activeNav, categories]);

  const megaMenuAvailable = useMemo(
    () => categories.filter((c) => !megaMenuSelection.includes(c.id)),
    [categories, megaMenuSelection]
  );

  const addToMegaMenu = (id: string) => {
    setMegaMenuSelection((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const removeFromMegaMenu = (id: string) => {
    setMegaMenuSelection((prev) => prev.filter((catId) => catId !== id));
  };

  const moveMegaMenuItem = (index: number, direction: -1 | 1) => {
    setMegaMenuSelection((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const reorderMegaMenuDrag = (fromIndex: number, toIndex: number) => {
    setMegaMenuSelection((prev) => {
      if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const saveMegaMenu = async () => {
    if (megaMenuSelection.length === 0 && categories.length > 0) {
      const confirmed = window.confirm(
        "No categories are selected for the mega menu. Saving now will hide the whole \"Browse categories\" panel on the homepage. Continue?"
      );
      if (!confirmed) return;
    }
    setSavingMegaMenu(true);
    try {
      const result = await reorderMegaMenuCategories(megaMenuSelection);
      if (result.success) {
        showToast("✓ Homepage mega menu updated!");
        const cats = await getCategories();
        if (cats && Array.isArray(cats)) setCategories(cats);
      } else {
        showToast("✗ Failed to save mega menu order");
      }
    } catch (err) {
      console.error("Failed saving mega menu order:", err);
      showToast("✗ Failed to save mega menu order");
    } finally {
      setSavingMegaMenu(false);
    }
  };

  const overdueStoreCount = useMemo(() => {
    return stores.filter((s) => s.settlementStatus === "overdue").length;
  }, [stores]);

  const hasFetchedData = useRef(false);

  useEffect(() => {
    // Skip heavy store/product/order fetching when on the logs view to keep logs clean
    if (activeNav === "logs" && !hasFetchedData.current) {
      setLoading(false);
      return;
    }

    if (!hasFetchedData.current) {
      hasFetchedData.current = true;
      fetchData();
    }
  }, [activeNav]);

  // Sync initialOrderId from route slug with selectedOrder
  useEffect(() => {
    if (initialOrderId && orders.length > 0) {
      const match = orders.find(
        (o) =>
          String(o.id) === String(initialOrderId) ||
          String(o.order_number).toLowerCase() === String(initialOrderId).toLowerCase() ||
          String(o.order_number).toLowerCase().includes(String(initialOrderId).toLowerCase())
      );
      if (match) {
        setSelectedOrder(match);
      }
    }
  }, [initialOrderId, orders]);

  // Compute effective date bounds and human-readable label
  const { effectiveStartDate, effectiveEndDate, filterLabel } = useMemo(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const formatYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (dashboardDateRange === "custom" && customRangeStart && customRangeEnd) {
      return {
        effectiveStartDate: customRangeStart,
        effectiveEndDate: customRangeEnd,
        filterLabel: `${customRangeStart} to ${customRangeEnd}`,
      };
    }

    if (dashboardDateRange === "today") {
      const todayStr = formatYMD(now);
      return {
        effectiveStartDate: todayStr,
        effectiveEndDate: todayStr,
        filterLabel: "Today",
      };
    }

    if (dashboardDateRange === "last_7_days") {
      const start = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      return {
        effectiveStartDate: formatYMD(start),
        effectiveEndDate: formatYMD(now),
        filterLabel: "Last 7 days",
      };
    }

    if (dashboardDateRange === "last_30_days") {
      const start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
      return {
        effectiveStartDate: formatYMD(start),
        effectiveEndDate: formatYMD(now),
        filterLabel: "Last 30 days",
      };
    }

    if (dashboardDateRange === "this_year") {
      const start = new Date(now.getFullYear(), 0, 1);
      return {
        effectiveStartDate: formatYMD(start),
        effectiveEndDate: formatYMD(now),
        filterLabel: "This Year",
      };
    }

    if (dashboardDateRange === "all_time") {
      return {
        effectiveStartDate: null,
        effectiveEndDate: null,
        filterLabel: "All Time",
      };
    }

    // Default: 'this_month' (Current Month)
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthName = now.toLocaleString("en-US", { month: "short" });
    return {
      effectiveStartDate: formatYMD(startOfMonth),
      effectiveEndDate: formatYMD(now),
      filterLabel: `This Month (${monthName})`,
    };
  }, [dashboardDateRange, customRangeStart, customRangeEnd]);

  // Re-fetch backend stats dynamically on date filter change
  useEffect(() => {
    if (activeNav !== "dashboard") return;
    let active = true;
    getAdminStats({
      range: dashboardDateRange,
      start_date: effectiveStartDate || undefined,
      end_date: effectiveEndDate || undefined,
    }).then((data) => {
      if (active && data) {
        setStatsData(data);
      }
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [activeNav, dashboardDateRange, effectiveStartDate, effectiveEndDate]);

  // Filtered orders matching the date range for dashboard KPI cards
  const dashboardFilteredOrders = useMemo(() => {
    if (!effectiveStartDate && !effectiveEndDate) return orders;
    return orders.filter((o) => {
      if (!o.created_at) return true;
      const orderDate = String(o.created_at).slice(0, 10);
      if (effectiveStartDate && orderDate < effectiveStartDate) return false;
      if (effectiveEndDate && orderDate > effectiveEndDate) return false;
      return true;
    });
  }, [orders, effectiveStartDate, effectiveEndDate]);

  // Filtered customers matching the date range
  const filteredCustomersCount = useMemo(() => {
    const customers = usersList.filter((u) => u.role === "customer");
    if (!effectiveStartDate && !effectiveEndDate) return customers.length;
    return customers.filter((u) => {
      const d = (u as any).created_at || (u as any).date_joined;
      if (!d) return true;
      const userDate = String(d).slice(0, 10);
      if (effectiveStartDate && userDate < effectiveStartDate) return false;
      if (effectiveEndDate && userDate > effectiveEndDate) return false;
      return true;
    }).length;
  }, [usersList, effectiveStartDate, effectiveEndDate]);

  // Total expenses matching the date range
  const totalExpenses = useMemo(() => {
    if (typeof statsData?.stats?.total_expenses === "number") {
      return statsData.stats.total_expenses;
    }
    if (expenseSummary && typeof expenseSummary.total_expense === "number") {
      return expenseSummary.total_expense;
    }
    return 0;
  }, [statsData?.stats?.total_expenses, expenseSummary]);

  // Compute live KPI metrics: Actual Net Income = Orders Net Income - Total Expenses
  const totalNetIncome = useMemo(() => {
    if (typeof statsData?.stats?.total_net_income === "number") {
      return statsData.stats.total_net_income;
    }
    const ordersNet = dashboardFilteredOrders
      .filter((o) => o.status !== "cancelled")
      .reduce((acc, o) => acc + getOrderNetIncome(o).netIncome, 0);
    return Math.round((ordersNet - totalExpenses) * 100) / 100;
  }, [statsData?.stats?.total_net_income, dashboardFilteredOrders, totalExpenses]);

  const rawStats = statsData?.stats || {
    total_net_income: totalNetIncome,
    total_expenses: totalExpenses,
    order_net_income: dashboardFilteredOrders.filter((o) => o.status !== "cancelled").reduce((acc, o) => acc + getOrderNetIncome(o).netIncome, 0),
    total_revenue: dashboardFilteredOrders.filter((o) => o.status !== "cancelled").reduce((acc, o) => acc + Number(o.total_amount || 0), 0),
    total_orders: dashboardFilteredOrders.length,
    total_customers: filteredCustomersCount,
    total_products: products.length,
    total_categories: categories.length,
    active_vendors: 4,
    avg_rating: 5.0,
    profit_est: 0,
    commission_est: 0,
    growth_percent: 0,
  };
  const canViewDashboard = user?.role === "admin" || (user?.permissions || []).includes("dashboard.view");
  const canViewFinancials = user?.role === "admin" || (user?.permissions || []).includes("dashboard.view_financials");
  const stats = {
    ...rawStats,
    total_net_income: canViewFinancials ? rawStats.total_net_income : 0,
    total_expenses: canViewFinancials ? rawStats.total_expenses : 0,
    order_net_income: canViewFinancials ? rawStats.order_net_income : 0,
    total_revenue: canViewFinancials ? rawStats.total_revenue : 0,
    profit_est: canViewFinancials ? rawStats.profit_est : 0,
    total_orders: canViewDashboard ? rawStats.total_orders : 0,
    total_customers: canViewDashboard ? rawStats.total_customers : 0,
  };

  const statusDist = statsData?.status_distribution || {
    delivered: orders.filter((o) => o.status === "delivered").length,
    shipped: orders.filter((o) => o.status === "shipped").length,
    processing: orders.filter((o) => o.status === "processing").length,
    pending: orders.filter((o) => o.status === "pending").length,
    total: orders.length,
  };

  // Filtered Products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat =
        productCategoryFilter === "all" ||
        p.category?.toLowerCase() === productCategoryFilter.toLowerCase() ||
        p.id?.toLowerCase().includes(productCategoryFilter.toLowerCase());
      const matchSearch =
        !searchGlobal ||
        p.name.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        p.sku?.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        p.category.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        p.id.toLowerCase().includes(searchGlobal.toLowerCase());
      const matchStatus =
        productStatusFilter === "all" ||
        (productStatusFilter === "active" && p.is_active !== false) ||
        (productStatusFilter === "inactive" && p.is_active === false);
      return matchCat && matchSearch && matchStatus;
    });
  }, [products, productCategoryFilter, productStatusFilter, searchGlobal]);

  // Warehouse & Catalog Stock Summary Calculation (Trade Price valuation, total units, retail value)
  const inventoryStockMetrics = useMemo(() => {
    let totalStockUnits = 0;
    let totalWarehouseTradeValue = 0;
    let totalWarehouseRetailValue = 0;
    let outOfStockCount = 0;
    let lowStockCount = 0;
    let activeCount = 0;
    let inactiveCount = 0;

    for (const p of products) {
      const stock = typeof p.stock === "number" ? p.stock : (parsePrice(String(p.stock)) || 0);
      const tp = parsePrice(p.tradePrice || (p as any).trade_price);
      const retail = parsePrice(p.discountedPrice || p.price || p.regularPrice);

      totalStockUnits += stock;
      totalWarehouseTradeValue += tp * stock;
      totalWarehouseRetailValue += retail * stock;

      if (p.is_active !== false) {
        activeCount++;
      } else {
        inactiveCount++;
      }

      if (stock <= 0) {
        outOfStockCount++;
      } else if (stock <= 5) {
        lowStockCount++;
      }
    }

    return {
      totalStockUnits,
      totalWarehouseTradeValue,
      totalWarehouseRetailValue,
      outOfStockCount,
      lowStockCount,
      inStockCount: products.length - outOfStockCount,
      activeCount,
      inactiveCount,
      estimatedProfitMargin: Math.max(0, totalWarehouseRetailValue - totalWarehouseTradeValue),
    };
  }, [products]);

  // Product Pagination calculations (20 per page)
  const totalProductPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE));
  const currentProductPage = Math.min(Math.max(1, productPage), totalProductPages);
  const paginatedProducts = useMemo(() => {
    const start = (currentProductPage - 1) * PRODUCTS_PER_PAGE;
    return filteredProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [filteredProducts, currentProductPage, PRODUCTS_PER_PAGE]);

  // Reset page to 1 when filters or search change
  useEffect(() => {
    setProductPage(1);
  }, [productCategoryFilter, productStatusFilter, searchGlobal]);

  // Product Selection & Bulk Action Helpers (Scoped to current page of 20 items)
  const isAllPageSelected =
    paginatedProducts.length > 0 &&
    paginatedProducts.every((p) => selectedProductIds.includes(p.id));

  const isSomePageSelected =
    paginatedProducts.some((p) => selectedProductIds.includes(p.id)) && !isAllPageSelected;

  const toggleSelectAllPage = () => {
    const currentPageIds = paginatedProducts.map((p) => p.id);
    if (isAllPageSelected) {
      // Deselect only products on the current page
      setSelectedProductIds((prev) => prev.filter((id) => !currentPageIds.includes(id)));
    } else {
      // Select ONLY the products on the current page (up to 20 items)
      const newIds = new Set([...selectedProductIds, ...currentPageIds]);
      setSelectedProductIds(Array.from(newIds));
    }
  };

  const toggleSelectProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const clearProductSelection = () => {
    setSelectedProductIds([]);
  };

  const handleExecuteBulkDelete = async () => {
    if (selectedProductIds.length === 0) return;
    setIsBulkDeleting(true);
    try {
      const res = await bulkDeleteProducts(selectedProductIds);
      if (res.success) {
        showToast(`✓ Successfully deleted ${selectedProductIds.length} product(s)!`);
        setSelectedProductIds([]);
        setShowBulkDeleteConfirm(false);
        fetchData();
      } else {
        alert("Error during bulk delete: " + (res.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Bulk delete failed:", err);
      alert("Failed to delete selected products.");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchStatus = orderStatusFilter === "all" || o.status === orderStatusFilter;
      const matchSearch =
        !searchGlobal ||
        o.order_number?.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        o.customer_name?.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        o.customer_email?.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        o.customer_phone?.toLowerCase().includes(searchGlobal.toLowerCase());
      return matchStatus && matchSearch;
    });
  }, [orders, orderStatusFilter, searchGlobal]);

  // Order Pagination calculations (10 per page)
  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));
  const currentOrderPage = Math.min(Math.max(1, orderPage), totalOrderPages);
  const paginatedOrders = useMemo(() => {
    const start = (currentOrderPage - 1) * ORDERS_PER_PAGE;
    return filteredOrders.slice(start, start + ORDERS_PER_PAGE);
  }, [filteredOrders, currentOrderPage, ORDERS_PER_PAGE]);

  // Reset order page to 1 when filters or search change
  useEffect(() => {
    setOrderPage(1);
  }, [orderStatusFilter, searchGlobal]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      const matchRole = userRoleFilter === "all" || u.role === userRoleFilter;
      const matchSearch =
        !searchGlobal ||
        u.email?.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        u.first_name?.toLowerCase().includes(searchGlobal.toLowerCase()) ||
        u.last_name?.toLowerCase().includes(searchGlobal.toLowerCase());
      return matchRole && matchSearch;
    });
  }, [usersList, userRoleFilter, searchGlobal]);

  // Hover state for interactive 7-day Sales Overview chart
  const [hoveredChartPoint, setHoveredChartPoint] = useState<number | null>(null);

  // Dynamic 7-day Sales Overview trend calculation
  const salesOverview = useMemo(() => {
    if (
      statsData?.sales_overview &&
      Array.isArray(statsData.sales_overview) &&
      statsData.sales_overview.length > 0
    ) {
      return statsData.sales_overview;
    }

    // Client-side fallback if backend stats data is loading or offline
    const daysArr = [];
    const weekdaysShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dayName = weekdaysShort[d.getDay()];
      const dateStr = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const dYMD = d.toISOString().split("T")[0];

      const dayOrders = orders.filter((o) => {
        if (!o.created_at || o.status === "cancelled") return false;
        try {
          return new Date(o.created_at).toISOString().split("T")[0] === dYMD;
        } catch {
          return false;
        }
      });
      const dayRev = dayOrders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0);

      daysArr.push({
        day: dayName,
        date: dateStr,
        revenue: dayRev,
        last_week_revenue: Math.max(0, Math.round(dayRev * 0.85)),
        orders_count: dayOrders.length,
        is_today: i === 0,
      });
    }
    return daysArr;
  }, [statsData?.sales_overview, orders]);

  // Dynamic SVG Chart Coordinates & Scaling
  const chartMetrics = useMemo(() => {
    if (!salesOverview || salesOverview.length === 0) {
      return {
        yMax: 24000,
        gridLabels: ["0k", "6k", "12k", "18k", "24k"],
        points: [],
        pointsLast: [],
        areaPath: "",
        thisWeekPath: "",
        lastWeekPath: "",
        activePoint: null,
      };
    }

    const maxRev = Math.max(
      ...salesOverview.map((d: any) => Number(d.revenue || 0)),
      ...salesOverview.map((d: any) => Number(d.last_week_revenue || 0)),
      100
    );

    // Compute pleasant scale steps (0k, 6k, 12k, 18k, 24k etc.)
    const rawStep = maxRev / 4;
    let step = Math.ceil(rawStep / 100) * 100;
    if (step < 500) step = 500;
    else if (step < 2000) step = Math.ceil(step / 500) * 500;
    else step = Math.ceil(step / 1000) * 1000;

    const yMax = step * 4;

    const formatK = (val: number) => {
      if (val === 0) return "0k";
      if (val >= 1000) {
        const k = val / 1000;
        return k % 1 === 0 ? `${k}k` : `${k.toFixed(1)}k`;
      }
      return `${val}`;
    };

    const gridLabels = [
      formatK(0),
      formatK(step),
      formatK(step * 2),
      formatK(step * 3),
      formatK(yMax),
    ];

    const xBase = 30;
    const xStep = 100;
    const yBaseline = 190;
    const yTop = 22;
    const ySpan = yBaseline - yTop; // 168px

    const points = salesOverview.map((item: any, i: number) => {
      const x = xBase + i * xStep;
      const rev = Number(item.revenue || 0);
      const ratio = yMax > 0 ? Math.min(1, Math.max(0, rev / yMax)) : 0;
      const y = yBaseline - ratio * ySpan;
      return {
        ...item,
        x,
        y: Math.round(y * 10) / 10,
        idx: i,
      };
    });

    const pointsLast = salesOverview.map((item: any, i: number) => {
      const x = xBase + i * xStep;
      const rev = Number(item.last_week_revenue || 0);
      const ratio = yMax > 0 ? Math.min(1, Math.max(0, rev / yMax)) : 0;
      const y = yBaseline - ratio * ySpan;
      return {
        x,
        y: Math.round(y * 10) / 10,
      };
    });

    const thisWeekPath =
      points.length > 0
        ? `M ${points.map((p: any) => `${p.x} ${p.y}`).join(" L ")}`
        : "";

    const lastWeekPath =
      pointsLast.length > 0
        ? `M ${pointsLast.map((p: any) => `${p.x} ${p.y}`).join(" L ")}`
        : "";

    const areaPath =
      points.length > 0
        ? `M ${points[0].x} ${points[0].y} L ${points.map((p: any) => `${p.x} ${p.y}`).join(" L ")} L ${points[points.length - 1].x} ${yBaseline} L ${points[0].x} ${yBaseline} Z`
        : "";

    const activeIdx =
      hoveredChartPoint !== null
        ? hoveredChartPoint
        : points.findIndex((p: any) => p.is_today) >= 0
        ? points.findIndex((p: any) => p.is_today)
        : points.length - 1;

    const activePoint = points[activeIdx] || points[points.length - 1] || null;

    return {
      yMax,
      gridLabels,
      points,
      pointsLast,
      areaPath,
      thisWeekPath,
      lastWeekPath,
      activePoint,
      activeIdx,
    };
  }, [salesOverview, hoveredChartPoint]);

  // Dynamic Top Selling Products calculation
  const dynamicTopSelling = useMemo(() => {
    if (
      statsData?.top_selling_products &&
      Array.isArray(statsData.top_selling_products) &&
      statsData.top_selling_products.length > 0
    ) {
      return statsData.top_selling_products;
    }

    // Client-side fallback aggregation
    const soldMap = new Map<
      string,
      { name: string; category: string; soldCount: number; revenue: number; image: string; bg: string }
    >();
    const bgColors = ["#FFEAF0", "#E4F7F8", "#FFF4DA", "#EFE9FF", "#E7F8F0"];

    orders.forEach((o) => {
      if (Array.isArray(o.items)) {
        o.items.forEach((item: any) => {
          const name = item.product_name || item.name || "Collector Item";
          const qty = Number(item.quantity || 1);
          const price = Number(item.price || 0);
          const existing = soldMap.get(name) || {
            name,
            category: "Anime figures",
            soldCount: 0,
            revenue: 0,
            image: item.image || "/images/figure-samurai-red.svg",
            bg: bgColors[soldMap.size % bgColors.length],
          };
          existing.soldCount += qty;
          existing.revenue += price * qty;
          soldMap.set(name, existing);
        });
      }
    });

    let result = Array.from(soldMap.values()).map((p, idx) => ({
      id: `top-${idx}`,
      name: p.name,
      category: p.category,
      sold: `${p.soldCount} sold`,
      sold_count: p.soldCount,
      revenue: `৳${p.revenue.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`,
      revenue_num: p.revenue,
      percent: 85,
      image: p.image,
      bg: p.bg,
    }));

    if (result.length < 4 && products.length > 0) {
      const existingNames = new Set(result.map((r) => r.name.toLowerCase()));
      const extra = products
        .filter((p) => !existingNames.has(p.name.toLowerCase()))
        .slice(0, 4 - result.length);

      extra.forEach((p, idx) => {
        const priceNum =
          typeof p.price === "number"
            ? p.price
            : parseFloat(String(p.price).replace(/[^0-9.]/g, "") || "49.99");
        result.push({
          id: p.id,
          name: p.name,
          category: p.category || "Anime figures",
          sold: `${p.stock || 45} in stock`,
          sold_count: p.stock || 45,
          revenue: `৳${priceNum.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`,
          revenue_num: priceNum,
          percent: 50 + idx * 12,
          image: p.image || "/images/figure-samurai-red.svg",
          bg: bgColors[(result.length + idx) % bgColors.length],
        });
      });
    }

    if (result.length === 0) {
      result = [
        {
          id: "1",
          name: "Neo Samurai",
          category: "Anime figures",
          sold: "312 sold",
          sold_count: 312,
          revenue: "৳10,918",
          revenue_num: 10918,
          percent: 92,
          bg: "#FFEAF0",
          image: "/images/figure-samurai-red.svg",
        },
        {
          id: "2",
          name: "Galaxy Station",
          category: "Bricks & sets",
          sold: "248 sold",
          sold_count: 248,
          revenue: "৳19,837",
          revenue_num: 19837,
          percent: 74,
          bg: "#E4F7F8",
          image: "/images/bricks-stack-sunny.svg",
        },
        {
          id: "3",
          name: "Robo Coder",
          category: "Building bricks",
          sold: "190 sold",
          sold_count: 190,
          revenue: "৳16,910",
          revenue_num: 16910,
          percent: 58,
          bg: "#FFF4DA",
          image: "/images/robot-yellow.svg",
        },
        {
          id: "4",
          name: "Sky Ninja",
          category: "Anime figures",
          sold: "164 sold",
          sold_count: 164,
          revenue: "৳4,838",
          revenue_num: 4838,
          percent: 45,
          bg: "#EFE9FF",
          image: "/images/figure-ninja-gold.svg",
        },
      ];
    }

    const maxSold = Math.max(...result.map((r) => r.sold_count || 1), 1);
    return result.slice(0, 4).map((item) => ({
      ...item,
      percent: Math.min(100, Math.max(15, Math.round(((item.sold_count || 1) / maxSold) * 100))),
    }));
  }, [statsData?.top_selling_products, orders, products]);

  // -------------------------------------------------------------
  // Product Navigation & Form Handlers
  // -------------------------------------------------------------
  const openNewProductForm = () => {
    setEditingProduct(null);
    setFormCategory(categories[0]?.id || "");
    setFormName("");
    setFormSlug("");
    setFormSku("");
    setFormRegularPrice("");
    setFormDiscountedPrice("");
    setFormTradePrice("");
    setFormStock("");
    setFormProductType("simple");
    setFormGroupItems([]);
    setFormIsActive(true);
    setPrimaryFile(null);
    setPrimaryPreviewUrl(null);
    setGalleryFiles([]);
    setGalleryPreviewUrls([]);
    setExistingGalleryImages([]);
    setDeletedGalleryImageIds([]);
    navigateTo("products-form");
  };

  const openEditProductForm = (prod: Product) => {
    setEditingProduct(prod);
    setFormCategory(prod.subcategoryId || prod.subcategory?.id || prod.category || categories[0]?.id || "");
    setFormName(prod.name || "");
    setFormSlug(prod.slug || prod.id || "");
    setFormSku(prod.sku || `KS-${prod.id.toUpperCase().slice(0, 6)}`);
    setFormRegularPrice(prod.regularPrice?.replace("৳", "") || prod.originalPrice?.replace("৳", "") || "");
    setFormDiscountedPrice(prod.discountedPrice?.replace("৳", "") || prod.price?.replace("৳", "") || "");
    setFormTradePrice(prod.tradePrice?.replace("৳", "") || "");
    setFormStock(prod.stock ?? 0);
    setFormProductType(prod.productType === "grouped" ? "grouped" : "simple");
    setFormGroupItems((prod.groupItems || []).map((g) => ({ childId: g.childId, quantity: g.quantity })));
    setFormIsActive(prod.is_active !== false);
    setPrimaryFile(null);
    setPrimaryPreviewUrl(prod.image || null);
    setGalleryFiles([]);
    setGalleryPreviewUrls([]);
    setExistingGalleryImages(prod.gallery_images || []);
    setDeletedGalleryImageIds([]);
    navigateTo("products-form");
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFormName(val);
    if (!editingProduct) {
      const generated = generateSlug(val);
      setFormSlug(generated);
    }
  };

  const handlePrimaryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setPrimaryFile(file);
      setPrimaryPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleGalleryFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const currentTotal = existingGalleryImages.length + galleryFiles.length;
    const availableSlots = 4 - currentTotal;
    if (availableSlots <= 0) {
      alert("Maximum 4 gallery images allowed. Please delete or remove an existing image before adding new ones.");
      e.target.value = "";
      return;
    }
    if (e.target.files && e.target.files.length > 0) {
      const allFiles = Array.from(e.target.files);
      if (allFiles.length > availableSlots) {
        alert(`Only ${availableSlots} more photo(s) can be added (maximum 4 gallery photos). The first ${availableSlots} selected image(s) will be added.`);
      }
      const newFiles = allFiles.slice(0, availableSlots);
      const newUrls = newFiles.map((file) => URL.createObjectURL(file));
      setGalleryFiles((prev) => [...prev, ...newFiles]);
      setGalleryPreviewUrls((prev) => [...prev, ...newUrls]);
      e.target.value = "";
    }
  };

  const removeGalleryFile = (index: number) => {
    setGalleryFiles((prev) => prev.filter((_, i) => i !== index));
    setGalleryPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingGalleryImage = (imageObj: any, index: number) => {
    if (imageObj.id) {
      setDeletedGalleryImageIds((prev) => [...prev, imageObj.id]);
    }
    setExistingGalleryImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveProduct = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formCategory) {
      alert("Please select a category.");
      return;
    }
    if (formProductType === "grouped" && formGroupItems.length === 0) {
      alert("Add at least one product to the bundle before saving.");
      return;
    }
    setSubmittingProduct(true);
    const formElement = e.currentTarget;
    const form = new FormData(formElement);

    const name = formName.trim();
    const slug = (formSlug.trim() || generateSlug(name)) || `prod-${Date.now()}`;
    const id = editingProduct ? editingProduct.id : slug;
    const sku = formSku.trim() || generateRandomSku(name);
    const subcategoryId = formCategory;
    const category = findRootCategoryId(categoryTree, formCategory) || formCategory;
    const description = (form.get("description") as string) || "";
    const regularPrice = formRegularPrice.startsWith("৳") ? formRegularPrice : `৳${formRegularPrice}`;
    const discountedPrice = formDiscountedPrice.startsWith("৳") ? formDiscountedPrice : `৳${formDiscountedPrice}`;
    const tradePriceValue =
      formProductType === "grouped"
        ? calculatedGroupTradePrice > 0
          ? calculatedGroupTradePrice.toFixed(2)
          : "0.00"
        : formTradePrice;
    const tradePrice = tradePriceValue.startsWith("৳") ? tradePriceValue : `৳${tradePriceValue}`;
    const stock = Number.isFinite(Number(formStock)) ? Math.max(0, Math.floor(Number(formStock))) : 0;

    const data = new FormData();
    data.append("id", id);
    data.append("slug", slug);
    data.append("sku", sku);
    data.append("name", name);
    data.append("category", category);
    if (subcategoryId) data.append("subcategoryId", subcategoryId);
    if (description) data.append("description", description);
    data.append("regularPrice", regularPrice);
    data.append("discountedPrice", discountedPrice);
    data.append("tradePrice", tradePrice);
    data.append("price", discountedPrice);
    data.append("originalPrice", regularPrice);
    data.append("productType", formProductType);
    data.append("is_active", String(formIsActive));
    if (formProductType === "grouped") {
      // A bundle has no stock of its own - availability comes from its items.
      data.append("stock", "0");
      data.append("groupItems", JSON.stringify(formGroupItems));
    } else {
      data.append("stock", String(stock));
    }
    data.append("discountPercent", String(calculatedDiscountPercent));

    // Primary image
    if (primaryFile) {
      data.append("image", primaryFile);
      data.append("image_file", primaryFile);
    }

    // Gallery images (new uploads)
    if (galleryFiles.length > 0) {
      galleryFiles.forEach((file) => {
        data.append("gallery_files", file);
      });
    }

    // Deleted existing gallery images
    if (deletedGalleryImageIds.length > 0) {
      deletedGalleryImageIds.forEach((gid) => {
        data.append("delete_gallery_ids", String(gid));
      });
    }

    try {
      if (editingProduct) {
        const res = await updateProduct(editingProduct.id, data);
        if (res.success) {
          showToast(`✓ Product "${name}" updated successfully!`);
          setEditingProduct(null);
          navigateTo("products-all");
          fetchData();
        } else {
          alert("Error updating product: " + (res.error || "Unknown"));
        }
      } else {
        const res = await createProduct(data);
        if (res.success) {
          showToast(`✓ Product "${name}" published to catalog!`);
          setEditingProduct(null);
          navigateTo("products-all");
          fetchData();
        } else {
          alert("Error creating product: " + (res.error || "Please check fields"));
        }
      }
    } catch (err) {
      console.error("Error saving product:", err);
    } finally {
      setSubmittingProduct(false);
    }
  };


  const handleDeleteProduct = async () => {
    if (!deletingProduct) return;
    const res = await deleteProduct(deletingProduct.id);
    if (res.success) {
      showToast(`✓ Product "${deletingProduct.name}" removed from catalog.`);
      setDeletingProduct(null);

      fetchData();
    } else {
      alert(res.error || "Could not delete product.");
    }
  };

  // -------------------------------------------------------------
  // Order Status Update Handler (Instant Optimistic DOM + Micro Loading Spinner)
  // -------------------------------------------------------------
  const handleUpdateStatus = async (orderId: number | string, newStatus: string) => {
    // Locate previous order status for rollback if request fails
    const previousOrder = orders.find(
      (o) => String(o.id) === String(orderId) || String(o.order_number) === String(orderId)
    );
    const previousStatus = previousOrder?.status || selectedOrder?.status;

    // 1. Instant DOM update (0ms latency!)
    setOrders((prev) =>
      prev.map((o) =>
        String(o.id) === String(orderId) || String(o.order_number) === String(orderId)
          ? { ...o, status: newStatus }
          : o
      )
    );
    setSelectedOrder((prev: any) =>
      prev && (String(prev.id) === String(orderId) || String(prev.order_number) === String(orderId))
        ? { ...prev, status: newStatus }
        : prev
    );

    // 2. Mark this order as updating (shows micro loading spinner beside dropdown)
    setUpdatingOrderIds((prev) => ({
      ...prev,
      [orderId]: true,
      ...(previousOrder?.id ? { [previousOrder.id]: true } : {}),
      ...(previousOrder?.order_number ? { [previousOrder.order_number]: true } : {}),
    }));

    try {
      const res = await updateOrderStatus(orderId, newStatus);
      if (res.success) {
        showToast(`✓ Order #${previousOrder?.order_number || orderId} status changed to ${newStatus.toUpperCase()}`);
        if (res.data) {
          setOrders((prev) =>
            prev.map((o) =>
              String(o.id) === String(orderId) || String(o.order_number) === String(orderId)
                ? { ...o, ...res.data, status: newStatus }
                : o
            )
          );
          setSelectedOrder((prev: any) =>
            prev && (String(prev.id) === String(orderId) || String(prev.order_number) === String(orderId))
              ? { ...prev, ...res.data, status: newStatus }
              : prev
          );
        }
      } else {
        // Rollback on server failure
        if (previousStatus) {
          setOrders((prev) =>
            prev.map((o) =>
              String(o.id) === String(orderId) || String(o.order_number) === String(orderId)
                ? { ...o, status: previousStatus }
                : o
            )
          );
          setSelectedOrder((prev: any) =>
            prev && (String(prev.id) === String(orderId) || String(prev.order_number) === String(orderId))
              ? { ...prev, status: previousStatus }
              : prev
          );
        }
        const errDetail = (res as any)?.data?.error || (res as any)?.error || (res as any)?.data?.detail || "Failed updating order status.";
        alert(typeof errDetail === "string" ? errDetail : "Failed updating order status.");
      }
    } catch (err: any) {
      if (previousStatus) {
        setOrders((prev) =>
          prev.map((o) =>
            String(o.id) === String(orderId) || String(o.order_number) === String(orderId)
              ? { ...o, status: previousStatus }
              : o
          )
        );
        setSelectedOrder((prev: any) =>
          prev && (String(prev.id) === String(orderId) || String(prev.order_number) === String(orderId))
            ? { ...prev, status: previousStatus }
            : prev
        );
      }
      alert("Failed updating order status.");
    } finally {
      setUpdatingOrderIds((prev) => {
        const next = { ...prev };
        delete next[orderId];
        if (previousOrder?.id) delete next[previousOrder.id];
        if (previousOrder?.order_number) delete next[previousOrder.order_number];
        return next;
      });
    }
  };

  const handleSaveOrderChanges = async (currentOrder: any) => {
    const orderId = currentOrder?.id || currentOrder?.order_number;
    if (!orderId) {
      alert("No order selected to update.");
      return;
    }
    if (!editOrderForm.customer_name?.trim()) {
      alert("Please enter customer name.");
      return;
    }
    if (!editOrderForm.customer_phone?.trim()) {
      alert("Please enter customer phone number.");
      return;
    }

    setSavingOrder(true);
    try {
      const payload = {
        customer_name: editOrderForm.customer_name.trim(),
        customer_email: editOrderForm.customer_email.trim(),
        customer_phone: editOrderForm.customer_phone.trim(),
        shipping_address: editOrderForm.shipping_address.trim(),
        status: editOrderForm.status,
        tracking_number: editOrderForm.tracking_number.trim(),
        carrier: editOrderForm.carrier.trim(),
        shipping_cost: Number(editOrderForm.shipping_cost) || 0,
        total_amount: Number(editOrderForm.total_amount) || 0,
        items: Array.isArray(editOrderForm.items)
          ? editOrderForm.items.map((it: any) => ({
              ...(it.id ? { id: it.id } : {}),
              product_id: it.productId || it.product_id || (typeof it.product === "object" ? it.product?.id : it.product),
              product_name: (it.product_name || "Item").trim(),
              quantity: Math.max(1, Number(it.quantity) || 1),
              price: Number(it.price) || 0,
              trade_price: it.trade_price || it.tradePrice || "",
            }))
          : [],
      };

      const res = await updateOrderDetails(orderId, payload);
      if (res.success) {
        const updated = res.data ? res.data : { ...currentOrder, ...payload };
        setOrders((prev) =>
          prev.map((o) =>
            String(o.id) === String(orderId) || String(o.order_number) === String(orderId)
              ? { ...o, ...updated }
              : o
          )
        );
        setSelectedOrder((prev: any) => ({ ...prev, ...updated }));
        setIsEditingOrder(false);
        showToast(`✓ Order #${currentOrder.order_number || orderId} updated successfully!`);
      } else {
        const errDetail = res.error || (res as any)?.data?.error || (res as any)?.data?.detail || "Failed to update order.";
        alert(typeof errDetail === "string" ? errDetail : JSON.stringify(errDetail));
      }
    } catch (err: any) {
      alert(err?.message || "Failed to save order changes.");
    } finally {
      setSavingOrder(false);
    }
  };

  // -------------------------------------------------------------
  // User Role Switch Handler
  // -------------------------------------------------------------
  const handleToggleUserRole = async (userId: number, currentRole: string) => {
    const newRole = currentRole === "admin" ? "customer" : "admin";
    const res = await updateUserRole(userId, newRole);
    if (res.success) {
      showToast(`✓ User role updated to ${newRole.toUpperCase()}`);
      fetchData();
    } else {
      alert("Failed updating user role.");
    }
  };


  // -------------------------------------------------------------
  // Add User Handler
  // -------------------------------------------------------------
  const handleCreateUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = formData.get("email") as string;
    const password = (formData.get("password") as string) || "User1234!";
    const first_name = formData.get("first_name") as string;
    const last_name = formData.get("last_name") as string;
    const phone = formData.get("phone") as string;
    const role = formData.get("role") as string;

    const custom_role = newUserRole === "staff" && newUserCustomRoleId ? Number(newUserCustomRoleId) : null;
    const res = await createUser({ email, password, first_name, last_name, phone, role: newUserRole, custom_role });
    if (res.success) {
      showToast(`✓ User account ${email} created!`);
      setIsAddUserOpen(false);
      setNewUserRole("customer");
      setNewUserCustomRoleId("");
      fetchData();
    } else {
      alert("Error creating user account.");
    }
  };

  return (
    <div className="h-screen w-full overflow-hidden bg-[#F6F2FC] text-[#171136] flex font-[family-name:var(--font-sans)]">
      {/* ------------------------------------------------------------- */}
      {/* Toast Notification Banner */}
      {/* ------------------------------------------------------------- */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#171136] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-top-4">
          <span className="w-2.5 h-2.5 rounded-full bg-[#00E599] animate-ping" />
          <span className="text-xs font-bold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-white/60 hover:text-white ml-2 cursor-pointer">
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* LEFT SIDEBAR MENU (Matches brickverse-admin-dashboard.svg) */}
      {/* ------------------------------------------------------------- */}
      <aside
        className={`h-full bg-gradient-to-b from-[#1C1440] to-[#120C2E] border-r border-[#2E2760] flex flex-col justify-between shrink-0 select-none z-30 overflow-y-auto transition-all duration-300 ${
          sidebarCollapsed ? "w-[72px]" : "w-[240px] lg:w-[260px]"
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[#2E2760]">
            <Link href="/" prefetch={true} className="flex items-center overflow-hidden">
              {/* Brickverse Brand Logo */}
              <Image
                src="/logo.png"
                alt="Kawaii Subete"
                width={130}
                height={40}
                className={sidebarCollapsed ? "w-8 h-8 object-contain shrink-0" : "h-9 w-auto object-contain shrink-0"}
              />
            </Link>

            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label="Toggle Sidebar"
              className="w-7 h-7 rounded-lg bg-[#2A2159] hover:bg-[#352b6d] flex items-center justify-center text-[#A79FD1] hover:text-white transition-colors shrink-0 cursor-pointer text-xs"
            >
              {sidebarCollapsed ? "»" : "«"}
            </button>
          </div>

          {/* Navigation Links */}
          <div className="p-3 space-y-2">
            {/* 1) Dashboard */}
            <button
              onClick={() => navigateTo("dashboard")}
              title="Dashboard"
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                activeNav === "dashboard"
                  ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                  : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
              }`}
            >
              <IconDashboard className={`w-4 h-4 shrink-0 ${activeNav === "dashboard" ? "text-white" : "text-[#A79FD1]"}`} />
              {!sidebarCollapsed && <span>Dashboard</span>}
            </button>

            {/* 2) Products Accordion */}
            {hasAnyPerm(user, [
              "products.view", "products.create", "products.edit", "products.delete",
              "products.bulk_delete", "products.toggle_active", "products.view_trade_price",
              "product_lots.view", "product_lots.create", "product_lots.edit", "product_lots.delete",
              "categories.view", "categories.create", "categories.edit", "categories.delete",
            ]) && (
            <div className="space-y-1">
              <button
                onClick={() => setProductsMenuOpen(!productsMenuOpen)}
                title="Products"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("products")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconBox className={`w-4 h-4 shrink-0 ${activeNav.startsWith("products") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Products</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      productsMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"
                    }`}
                  />
                )}
              </button>

              {productsMenuOpen && !sidebarCollapsed && (
                <div className="pl-8 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("products-all")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "products-all"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>All Products</span>
                  </button>
                  <button
                    onClick={() => navigateTo("products-taxonomy")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "products-taxonomy"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Categories</span>
                  </button>
                </div>
              )}
            </div>

            )}

            {/* 2b) Orders Accordion (Immediately after Products) */}
            {hasAnyPerm(user, ["orders.view", "orders.edit", "orders.update_status", "orders.delete", "orders.print_invoice", "orders.create_custom"]) && (
            <div className="space-y-1">
              <button
                onClick={() => setOrdersMenuOpen(!ordersMenuOpen)}
                title="Orders"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("orders")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconOrders className={`w-4 h-4 shrink-0 ${activeNav.startsWith("orders") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Orders</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      ordersMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"
                    }`}
                  />
                )}
              </button>

              {ordersMenuOpen && !sidebarCollapsed && (
                <div className="pl-8 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("orders-all", "/admin/orders")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "orders-all"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>All Orders</span>
                  </button>
                  <button
                    onClick={() => navigateTo("orders-custom", "/admin/custom-order")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "orders-custom"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Add Custom Order</span>
                  </button>
                </div>
              )}
            </div>

            )}

            {/* 2c) Appearance Accordion */}
            {hasAnyPerm(user, [
              "appearance.mega_menu.view", "appearance.mega_menu.edit",
              "appearance.sections.view", "appearance.sections.edit",
              "appearance.hero_slides.view", "appearance.hero_slides.create", "appearance.hero_slides.edit", "appearance.hero_slides.delete",
              "appearance.promo_banners.view", "appearance.promo_banners.create", "appearance.promo_banners.edit", "appearance.promo_banners.delete",
            ]) && (
            <div className="space-y-1">
              <button
                onClick={() => setAppearanceMenuOpen(!appearanceMenuOpen)}
                title="Appearance"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("appearance")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconPalette className={`w-4 h-4 shrink-0 ${activeNav.startsWith("appearance") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Appearance</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      appearanceMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"
                    }`}
                  />
                )}
              </button>

              {appearanceMenuOpen && !sidebarCollapsed && (
                <div className="pl-8 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("appearance-mega-menu")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "appearance-mega-menu"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Homepage Mega Menu</span>
                  </button>
                  <button
                    onClick={() => navigateTo("appearance-homepage-sections")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "appearance-homepage-sections"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Homepage Sections</span>
                  </button>
                  <button
                    onClick={() => navigateTo("appearance-hero-slides")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "appearance-hero-slides"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Hero Slide</span>
                  </button>
                  <button
                    onClick={() => navigateTo("appearance-promo-banners")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "appearance-promo-banners"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Promo Banners</span>
                  </button>
                </div>
              )}
            </div>

            )}

            {/* 2c) Blog Accordion */}
            {hasAnyPerm(user, [
              "blog.view", "blog.create", "blog.edit", "blog.delete", "blog.upload_media",
              "blog_taxonomy.view", "blog_taxonomy.create", "blog_taxonomy.edit", "blog_taxonomy.delete",
            ]) && (
            <div className="space-y-1">
              <button
                onClick={() => setBlogMenuOpen(!blogMenuOpen)}
                title="Blog"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("blog")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconLayers className={`w-4 h-4 shrink-0 ${activeNav.startsWith("blog") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Blog</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      blogMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"
                    }`}
                  />
                )}
              </button>

              {blogMenuOpen && !sidebarCollapsed && (
                <div className="pl-8 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("blog-all")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "blog-all"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>All Posts</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingBlogPostId(undefined);
                      navigateTo("blog-form");
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "blog-form"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>New Post</span>
                  </button>
                  <button
                    onClick={() => navigateTo("blog-taxonomy")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "blog-taxonomy"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Categories &amp; Tags</span>
                  </button>
                </div>
              )}
            </div>

            )}

            {/* 2d) Marketing Accordion */}
            {hasAnyPerm(user, ["coupons.view", "coupons.create", "coupons.edit", "coupons.delete", "coupons.toggle_active"]) && (
            <div className="space-y-1">
              <button
                onClick={() => setMarketingMenuOpen(!marketingMenuOpen)}
                title="Marketing"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("marketing")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconMegaphone className={`w-4 h-4 shrink-0 ${activeNav.startsWith("marketing") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Marketing</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      marketingMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"
                    }`}
                  />
                )}
              </button>

              {marketingMenuOpen && !sidebarCollapsed && (
                <div className="pl-6 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("marketing-coupons")}
                    className={`w-full text-left px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                      activeNav === "marketing-coupons"
                        ? "text-[#FF1774] bg-[#FFEAF0] shadow-xs"
                        : "text-[#C7C0E8] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${activeNav === "marketing-coupons" ? "bg-[#FF1774]" : "bg-[#7A72A8]"}`} />
                    <span className="truncate">Coupons &amp; Discounts</span>
                  </button>

                  <div className="w-full px-3.5 py-2 rounded-2xl text-xs font-semibold flex items-center justify-between text-[#8880B5] opacity-60 cursor-not-allowed select-none">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-[#5D5585] shrink-0" />
                      <span>Campaigns</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#2A2159] text-[9.5px] font-extrabold text-[#A79FD1] tracking-wider">
                      SOON
                    </span>
                  </div>

                  <div className="w-full px-3.5 py-2 rounded-2xl text-xs font-semibold flex items-center justify-between text-[#8880B5] opacity-60 cursor-not-allowed select-none">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-[#5D5585] shrink-0" />
                      <span>Email Templates</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#2A2159] text-[9.5px] font-extrabold text-[#A79FD1] tracking-wider">
                      SOON
                    </span>
                  </div>
                </div>
              )}
            </div>

            )}

            {/* 4) Users Accordion */}
            {hasAnyPerm(user, ["users.view", "users.create", "users.edit", "users.delete"]) && (
            <div className="space-y-1">
              <button
                onClick={() => setUsersMenuOpen(!usersMenuOpen)}
                title="Users"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("users")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconUsers className={`w-4 h-4 shrink-0 ${activeNav.startsWith("users") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Users</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      usersMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"
                    }`}
                  />
                )}
              </button>

              {usersMenuOpen && !sidebarCollapsed && (
                <div className="pl-8 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("users-all")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "users-all"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>All Users</span>
                  </button>
                </div>
              )}
            </div>

            )}

            {/* 5) Partner Stores Accordion */}
            {hasAnyPerm(user, [
              "stores.view", "stores.create", "stores.edit", "stores.delete",
              "stores.add_product", "stores.record_sale", "stores.record_return", "stores.payments", "stores.settlement",
            ]) && (
            <div className="space-y-1">
              <button
                onClick={() => setStoresMenuOpen(!storesMenuOpen)}
                title="Partner Stores"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("stores")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconPartnerStore className={`w-4 h-4 shrink-0 ${activeNav.startsWith("stores") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Partner Stores</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${storesMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"}`} />
                )}
              </button>

              {storesMenuOpen && !sidebarCollapsed && (
                <div className="pl-8 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("stores-all")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "stores-all" ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]" : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>All Stores</span>
                  </button>
                  <button
                    onClick={() => navigateTo("stores-form")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "stores-form" ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]" : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Add Store</span>
                  </button>
                </div>
              )}
            </div>

            )}

            {/* 6) Expenses Parent Menu */}
            {hasAnyPerm(user, ["expenses.view", "expenses.create", "expenses.edit", "expenses.delete"]) && (
            <div className="space-y-1">
              <button
                onClick={() => navigateTo("expenses-all")}
                title="Expenses"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("expenses")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconWallet className={`w-4 h-4 shrink-0 ${activeNav.startsWith("expenses") ? "text-[#FF4D6D]" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Expenses</span>}
                </div>
              </button>
            </div>

            )}

            {/* 6) Settings Accordion (Parent Menu with Change Password Submenu) */}
            <div className="space-y-1">
              <button
                onClick={() => setSettingsMenuOpen(!settingsMenuOpen)}
                title="Settings"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav.startsWith("settings")
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconSettings className={`w-4 h-4 shrink-0 ${activeNav.startsWith("settings") ? "text-white" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Settings</span>}
                </div>
                {!sidebarCollapsed && (
                  <IconChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      settingsMenuOpen ? "rotate-0 text-white" : "-rotate-90 text-[#A79FD1]"
                    }`}
                  />
                )}
              </button>

              {settingsMenuOpen && !sidebarCollapsed && (
                <div className="pl-8 pr-1 py-1 space-y-1">
                  <button
                    onClick={() => navigateTo("settings-password")}
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      activeNav === "settings-password"
                        ? "text-[#FF4D6D] font-extrabold bg-[#2A2159]"
                        : "text-[#A79FD1] hover:text-white hover:bg-[#2A2159]/40"
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>Change Password</span>
                  </button>
                </div>
              )}
            </div>

            {/* 7) Logs */}
            {hasAnyPerm(user, ["logs.view", "logs.manage"]) && (
            <div className="space-y-1">
              <button
                onClick={() => navigateTo("logs")}
                title="System & Request Logs"
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-[13.5px] transition-all cursor-pointer relative ${
                  activeNav === "logs"
                    ? "bg-[#2A2159] text-white before:absolute before:left-0 before:top-2.5 before:bottom-2.5 before:w-1 before:rounded-r-sm before:bg-[#FF4D6D]"
                    : "text-[#C7C0E8] hover:bg-[#2A2159]/60 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <IconTerminal className={`w-4 h-4 shrink-0 ${activeNav === "logs" ? "text-[#2ECC8F]" : "text-[#A79FD1]"}`} />
                  {!sidebarCollapsed && <span>Logs</span>}
                </div>
                {!sidebarCollapsed && (
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#2ECC8F]/20 text-[#2ECC8F] text-[10px] font-bold border border-[#2ECC8F]/30">
                      LIVE
                    </span>
                  </div>
                )}
              </button>
            </div>

            )}

            {/* STORE Section (Matching SVG) */}
            <div className="pt-4 border-t border-[#2E2760] space-y-1">
              {!sidebarCollapsed && (
                <p className="px-3 text-[10.5px] font-bold text-[#7A72A8] uppercase tracking-wider mb-2">
                  STORE
                </p>
              )}
              <Link
                href="/"
                target="_blank"
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-[#C7C0E8] hover:text-white hover:bg-[#2A2159]/60 transition-colors cursor-pointer"
              >
                <IconStore className="w-4 h-4 text-[#A79FD1]" />
                {!sidebarCollapsed && <span>View storefront</span>}
              </Link>
              {hasAnyPerm(user, [
                "events.view", "events.create", "events.manage_products", "events.return_stock",
                "events.view_orders", "events.create_order", "events.cancel_order",
                "events.view_expenses", "events.manage_expenses",
              ]) && (
              <button
                type="button"
                onClick={() => navigateTo("events")}
                title="Event List"
                aria-label="Event List"
                aria-current={activeNav === "events" && !eventDetailId && !eventOrdersRoute ? "page" : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${activeNav === "events" ? "bg-[#2A2159] text-white" : "text-[#C7C0E8] hover:text-white hover:bg-[#2A2159]/60"}`}
              >
                <IconTicket className="w-4 h-4 shrink-0 text-[#A79FD1]" />
                {!sidebarCollapsed && <span>Event List</span>}
              </button>
              )}
              {hasPerm(user, "roles.view") && (
                <button
                  type="button"
                  onClick={() => navigateTo("roles-manage")}
                  title="Role Manage"
                  aria-label="Role Manage"
                  aria-current={activeNav === "roles-manage" ? "page" : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${activeNav === "roles-manage" ? "bg-[#2A2159] text-white" : "text-[#C7C0E8] hover:text-white hover:bg-[#2A2159]/60"}`}
                >
                  <IconShield className="w-4 h-4 shrink-0 text-[#A79FD1]" />
                  {!sidebarCollapsed && <span>Role Manage</span>}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Profile Card at bottom (Matching SVG) */}
        <div className="p-3 border-t border-[#2E2760] relative" ref={sidebarProfileMenuRef}>
          {sidebarProfileMenuOpen && !sidebarCollapsed && (
            <div className="absolute bottom-full left-3 right-3 mb-2 bg-[#241D54] border border-[#2E2760] rounded-2xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => {
                  setSidebarProfileMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#FF6B85] hover:bg-[#2A2159] transition-colors cursor-pointer text-left"
              >
                <IconLogOut className="w-4 h-4" />
                <span>Log out</span>
              </button>
            </div>
          )}
          <div className="bg-[#241D54] rounded-2xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#FF4D6D] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                {avatarInitial}
              </div>
              {!sidebarCollapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-xs text-white truncate">
                    {userFullName}
                  </span>
                  <span className="text-[11px] font-medium text-[#A79FD1] truncate">
                    {user?.custom_role_name || (user?.role === "admin" ? "Store admin" : "Store staff")}
                  </span>
                </div>
              )}
            </div>
            {!sidebarCollapsed && (
              <button
                onClick={() => setSidebarProfileMenuOpen(!sidebarProfileMenuOpen)}
                className="text-[#A79FD1] hover:text-white p-1 transition-colors cursor-pointer"
                title="Account menu"
              >
                <IconDots className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------------------- */}
      {/* MAIN CONTENT AREA */}
      {/* ------------------------------------------------------------- */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-y-auto">
        {/* Top Header Bar (Matching brickverse-admin-dashboard.svg) */}
        <header className="bg-white border-b border-[#EAE3F7] sticky top-0 z-20 px-6 sm:px-8 py-3.5 flex items-center justify-between gap-4 shrink-0">
          {/* Search Bar matching SVG */}
          <div className="relative w-full max-w-sm sm:max-w-md">
            <IconSearch className="w-4 h-4 text-[#736E9B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search orders, products, customers…"
              value={searchGlobal}
              onChange={(e) => setSearchGlobal(e.target.value)}
              className="w-full bg-[#F6F1FF] border border-[#EAE3F7] rounded-full pl-10 pr-4 py-2.5 text-xs text-[#171136] placeholder-[#736E9B] focus:outline-none focus:border-[#FF4D6D] transition-all"
            />
            {searchGlobal && (
              <button
                onClick={() => setSearchGlobal("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <IconClose className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* Notification Bell */}
            <button
              title="Notifications"
              onClick={() => showToast("🔔 All systems operational. 0 alerts.")}
              className="w-9 h-9 rounded-full bg-[#F6F1FF] border border-[#EAE3F7] flex items-center justify-center text-[#3B3468] hover:bg-[#EFE9FF] transition-all cursor-pointer relative"
            >
              <IconBell className="w-4 h-4" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF4D6D] absolute top-1.5 right-1.5 border-2 border-white" />
            </button>

            {/* Messages / Mail */}
            <button
              title="Messages"
              onClick={() => showToast("✉️ 0 unread customer messages.")}
              className="w-9 h-9 rounded-full bg-[#F6F1FF] border border-[#EAE3F7] flex items-center justify-center text-[#3B3468] hover:bg-[#EFE9FF] transition-all cursor-pointer relative"
            >
              <IconMail className="w-4 h-4" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#13BFC9] absolute top-1.5 right-1.5 border-2 border-white" />
            </button>

            {/* Vertical Divider */}
            <div className="h-6 w-px bg-[#EAE3F7] mx-1 hidden sm:block" />

            {/* Admin Avatar & Dropdown Pill */}
            <div className="relative" ref={profileDropdownRef}>
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2.5 p-1 sm:pr-3 rounded-full hover:bg-[#F6F1FF] border border-transparent hover:border-[#EAE3F7] transition-all cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-[#EFE9FF] text-[#7B5CFF] flex items-center justify-center font-extrabold text-xs shrink-0">
                  {avatarInitial}
                </div>
                <div className="hidden sm:flex flex-col text-left">
                  <span className="font-bold text-xs text-[#171136] leading-tight truncate">
                    {userFullName}
                  </span>
                  <span className="text-[10px] font-medium text-[#736E9B] leading-tight">
                    {user?.custom_role_name || (user?.role === "admin" ? "Store admin" : "Store staff")}
                  </span>
                </div>
                <IconChevronDown className="w-3 h-3 text-[#736E9B] hidden sm:block" />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 top-12 w-56 bg-white rounded-2xl shadow-2xl border border-[#EAE3F7] p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="p-2 border-b border-[#F0EBF8] mb-1.5">
                    <p className="font-bold text-xs text-[#171136]">
                      {userFullName}
                    </p>
                    <p className="text-[10.5px] text-[#736E9B] truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/"
                    target="_blank"
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#3B3468] hover:bg-[#F6F1FF] transition-colors"
                  >
                    <IconExternalLink className="w-3.5 h-3.5 text-[#736E9B]" />
                    <span>Storefront</span>
                  </Link>
                  <button
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-500 hover:bg-red-50 transition-colors cursor-pointer text-left"
                  >
                    <IconLogOut className="w-3.5 h-3.5" />
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Main Workspace Views */}
        <main className="p-4 sm:p-8 flex-1">
          {/* ========================================================= */}
          {/* 1) VIEW: DASHBOARD (Matches brickverse-admin-dashboard.svg) */}
          {/* ========================================================= */}
          {activeNav === "dashboard" && (
            <div className="space-y-6 max-w-[1400px]">
              {/* Page Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[28px] text-[#171136] tracking-tight">
                    Dashboard
                  </h1>
                  <p className="text-xs sm:text-[13.5px] text-[#736E9B] mt-0.5">
                    Welcome back, {userFirstName}. Here&apos;s what&apos;s happening with your store today.
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  {/* Interactive Date Range Filter Dropdown */}
                  <div className="relative" ref={dateFilterRef}>
                    <button
                      type="button"
                      onClick={() => setDateFilterOpen((prev) => !prev)}
                      className="px-4 py-2.5 rounded-full bg-white border border-[#EAE3F7] hover:border-[#D1C5EB] flex items-center gap-2 text-xs font-semibold text-[#171136] shadow-xs cursor-pointer transition-all active:scale-98"
                      title="Filter dashboard statistics by date range"
                    >
                      <IconFilter className="w-3.5 h-3.5 text-[#FF4D6D]" />
                      <span className="font-semibold text-[#171136]">{filterLabel}</span>
                      <IconChevronDown className={`w-3.5 h-3.5 text-[#736E9B] transition-transform duration-200 ${dateFilterOpen ? "rotate-180" : ""}`} />
                    </button>

                    {dateFilterOpen && (
                      <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl border border-[#EAE3F7] shadow-[0_10px_35px_rgba(23,17,54,0.12)] p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#736E9B] mb-2 px-1">
                          Filter Period
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 mb-3">
                          {[
                            { id: "this_month", label: "This Month (Default)" },
                            { id: "today", label: "Today" },
                            { id: "last_7_days", label: "Last 7 Days" },
                            { id: "last_30_days", label: "Last 30 Days" },
                            { id: "this_year", label: "This Year" },
                            { id: "all_time", label: "All Time" },
                          ].map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setDashboardDateRange(item.id);
                                setDateFilterOpen(false);
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold transition-all cursor-pointer flex items-center justify-between ${
                                dashboardDateRange === item.id
                                  ? "bg-[#FFEAF0] text-[#FF4D6D] border border-[#FF4D6D]/30"
                                  : "text-[#3B3468] hover:bg-[#FAF8FD] border border-transparent"
                              }`}
                            >
                              <span>{item.label}</span>
                              {dashboardDateRange === item.id && <IconCheck className="w-3 h-3 text-[#FF4D6D]" />}
                            </button>
                          ))}
                        </div>

                        <div className="border-t border-[#F0EBF8] pt-3">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#736E9B] mb-2 px-1">
                            Specific Date to Date
                          </div>
                          <div className="space-y-2">
                            <div>
                              <label className="text-[10.5px] font-semibold text-[#736E9B] block mb-1">
                                From Date
                              </label>
                              <input
                                type="date"
                                value={customRangeStart}
                                onChange={(e) => setCustomRangeStart(e.target.value)}
                                className="w-full text-xs px-3 py-1.5 rounded-xl border border-[#EAE3F7] focus:outline-none focus:border-[#FF4D6D] bg-[#FAF8FD] text-[#171136]"
                              />
                            </div>
                            <div>
                              <label className="text-[10.5px] font-semibold text-[#736E9B] block mb-1">
                                To Date
                              </label>
                              <input
                                type="date"
                                value={customRangeEnd}
                                onChange={(e) => setCustomRangeEnd(e.target.value)}
                                className="w-full text-xs px-3 py-1.5 rounded-xl border border-[#EAE3F7] focus:outline-none focus:border-[#FF4D6D] bg-[#FAF8FD] text-[#171136]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (customRangeStart && customRangeEnd) {
                                  setDashboardDateRange("custom");
                                  setDateFilterOpen(false);
                                } else {
                                  showToast("⚠️ Please select both From and To dates.");
                                }
                              }}
                              className="w-full mt-1.5 py-2 rounded-xl bg-gradient-to-r from-[#FF4D6D] to-[#FF7A93] hover:from-[#ff3358] hover:to-[#ff6380] text-white text-xs font-bold transition-all shadow-sm shadow-[#FF4D6D]/20 active:scale-98 cursor-pointer"
                            >
                              Apply Date Filter
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Export Button */}
                  <button
                    onClick={() => showToast(`📊 ${filterLabel} performance export downloaded.`)}
                    className="px-5 py-2.5 rounded-full bg-[#171136] hover:bg-[#251c4a] text-white text-xs font-bold flex items-center gap-2 shadow-md transition-all active:scale-98 cursor-pointer"
                  >
                    <IconDownload className="w-3.5 h-3.5" />
                    <span>Export</span>
                  </button>
                </div>
              </div>

              {/* 4 Major KPI Cards (Matching SVG) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {/* 1. Total revenue */}
                <div className="bg-white rounded-[20px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                  <div className="flex items-start justify-between">
                    <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#FF4D6D] to-[#FF7A93] flex items-center justify-center text-white shadow-md shadow-[#FF4D6D]/20">
                      <IconWallet className="w-5 h-5" />
                    </div>
                    <span className="text-[11.5px] font-semibold text-[#736E9B]">
                      Total revenue
                    </span>
                  </div>
                  <div className="mt-4">
                    {loading && !statsData ? (
                      <div className="h-8 w-36 bg-[#F4F0FB] animate-pulse rounded-lg my-1" />
                    ) : (
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block font-mono">
                        ৳{Number(stats.total_revenue || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#E7F8F0] text-[#2ECC8F] text-[11px] font-extrabold flex items-center gap-1">
                        <IconTrendingUp className="w-3 h-3" />
                        +12.4%
                      </span>
                      <span className="text-[10.5px] text-[#736E9B] truncate">{filterLabel}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Orders */}
                <div className="bg-white rounded-[20px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                  <div className="flex items-start justify-between">
                    <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#6B3BF7] to-[#B14BE8] flex items-center justify-center text-white shadow-md shadow-[#6B3BF7]/20">
                      <IconBag className="w-5 h-5" />
                    </div>
                    <span className="text-[11.5px] font-semibold text-[#736E9B]">
                      Orders
                    </span>
                  </div>
                  <div className="mt-4">
                    {loading && !statsData ? (
                      <div className="h-8 w-20 bg-[#F4F0FB] animate-pulse rounded-lg my-1" />
                    ) : (
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block font-mono">
                        {(stats.total_orders || 0).toLocaleString("en-US")}
                      </span>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#E7F8F0] text-[#2ECC8F] text-[11px] font-extrabold flex items-center gap-1">
                        <IconTrendingUp className="w-3 h-3" />
                        +8.1%
                      </span>
                      <span className="text-[10.5px] text-[#736E9B]">vs last week</span>
                    </div>
                  </div>
                </div>

                {/* 3. New customers */}
                <div className="bg-white rounded-[20px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                  <div className="flex items-start justify-between">
                    <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#13BFC9] to-[#57E0C9] flex items-center justify-center text-white shadow-md shadow-[#13BFC9]/20">
                      <IconUsers className="w-5 h-5" />
                    </div>
                    <span className="text-[11.5px] font-semibold text-[#736E9B]">
                      New customers
                    </span>
                  </div>
                  <div className="mt-4">
                    {loading && !statsData ? (
                      <div className="h-8 w-20 bg-[#F4F0FB] animate-pulse rounded-lg my-1" />
                    ) : (
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block font-mono">
                        {(stats.total_customers || 0).toLocaleString("en-US")}
                      </span>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#E7F8F0] text-[#2ECC8F] text-[11px] font-extrabold flex items-center gap-1">
                        <IconTrendingUp className="w-3 h-3" />
                        +3.2%
                      </span>
                      <span className="text-[10.5px] text-[#736E9B]">vs last week</span>
                    </div>
                  </div>
                </div>

                {/* 4. Net income */}
                <div className="bg-white rounded-[20px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                  <div className="flex items-start justify-between">
                    <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#10B981] to-[#059669] flex items-center justify-center text-white shadow-md shadow-[#10B981]/20">
                      <IconTrendingUp className="w-5 h-5" />
                    </div>
                    <span className="text-[11.5px] font-semibold text-[#736E9B]">
                      Net income
                    </span>
                  </div>
                  <div className="mt-4">
                    {loading && !statsData ? (
                      <div className="h-8 w-36 bg-[#F4F0FB] animate-pulse rounded-lg my-1" />
                    ) : (
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block font-mono">
                        ৳{Number((stats as any).total_net_income ?? totalNetIncome ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#E7F8F0] text-[#059669] text-[11px] font-extrabold flex items-center gap-1">
                        <IconTrendingUp className="w-3 h-3" />
                        After expenses
                      </span>
                      <span 
                        className="text-[10.5px] text-[#736E9B] truncate"
                        title={`Store order profit (৳${Number(stats.order_net_income ?? 0).toFixed(2)}) − store expenses (৳${Number(totalExpenses).toFixed(2)}) + event net income (৳${Number(stats.event_net_income ?? 0).toFixed(2)})`}
                      >
                        {Number((stats as any).total_expenses ?? totalExpenses ?? 0) > 0 ? (
                          `-৳${Number((stats as any).total_expenses ?? totalExpenses ?? 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} exp`
                        ) : (
                          "excluding cancelled"
                        )}
                      </span>
                    </div>
                    {stats.event_costs_missing ? (
                      <p className="mt-2 text-xs text-[#8A4A00]">Partial total · some event trade costs are missing</p>
                    ) : stats.event_costs_estimated ? (
                      <p className="mt-2 text-xs text-[#736E9B]">Includes estimated event costs</p>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Middle Row Grid: Sales Overview (Left) + Top Selling Products (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Sales Overview Card */}
                <div className="lg:col-span-7 xl:col-span-8 bg-white rounded-[22px] border border-[#EAE3F7] p-6 shadow-[0_4px_25px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                      <div>
                        <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base sm:text-[16.5px] text-[#171136]">
                          Sales overview
                        </h2>
                        <p className="text-xs text-[#736E9B] mt-0.5">
                          Revenue trend for the last 7 days
                        </p>
                      </div>

                      <div className="flex items-center gap-4 text-[11.5px] font-semibold">
                        <span className="flex items-center gap-1.5 text-[#3B3468]">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#FF4D6D]" />
                          This week
                        </span>
                        <span className="flex items-center gap-1.5 text-[#736E9B]">
                          <span className="w-3.5 h-0.5 rounded-full bg-[#D8D2EE]" />
                          Last week
                        </span>
                      </div>
                    </div>

                    {/* SVG Area Chart matching brickverse-admin-dashboard.svg */}
                    <div className="w-full relative h-[250px] select-none">
                      <svg viewBox="0 0 650 240" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="chartGradientFillAdmin" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#FF4D6D" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#FF4D6D" stopOpacity="0" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal Grid lines */}
                        <line x1="25" y1="190" x2="630" y2="190" stroke="#F0EBFA" strokeWidth="1.2" />
                        <text x="16" y="194" fontFamily="inherit" fontSize="10" fontWeight="500" fill="#736E9B" textAnchor="end">
                          {chartMetrics.gridLabels[0]}
                        </text>

                        <line x1="25" y1="148" x2="630" y2="148" stroke="#F0EBFA" strokeWidth="1.2" />
                        <text x="16" y="152" fontFamily="inherit" fontSize="10" fontWeight="500" fill="#736E9B" textAnchor="end">
                          {chartMetrics.gridLabels[1]}
                        </text>

                        <line x1="25" y1="106" x2="630" y2="106" stroke="#F0EBFA" strokeWidth="1.2" />
                        <text x="16" y="110" fontFamily="inherit" fontSize="10" fontWeight="500" fill="#736E9B" textAnchor="end">
                          {chartMetrics.gridLabels[2]}
                        </text>

                        <line x1="25" y1="64" x2="630" y2="64" stroke="#F0EBFA" strokeWidth="1.2" />
                        <text x="16" y="68" fontFamily="inherit" fontSize="10" fontWeight="500" fill="#736E9B" textAnchor="end">
                          {chartMetrics.gridLabels[3]}
                        </text>

                        <line x1="25" y1="22" x2="630" y2="22" stroke="#F0EBFA" strokeWidth="1.2" />
                        <text x="16" y="26" fontFamily="inherit" fontSize="10" fontWeight="500" fill="#736E9B" textAnchor="end">
                          {chartMetrics.gridLabels[4]}
                        </text>

                        {/* Gradient Area Fill */}
                        {chartMetrics.areaPath && (
                          <path
                            d={chartMetrics.areaPath}
                            fill="url(#chartGradientFillAdmin)"
                          />
                        )}

                        {/* Last Week muted path */}
                        {chartMetrics.lastWeekPath && (
                          <path
                            d={chartMetrics.lastWeekPath}
                            fill="none"
                            stroke="#D8D2EE"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}

                        {/* This Week active path */}
                        {chartMetrics.thisWeekPath && (
                          <path
                            d={chartMetrics.thisWeekPath}
                            fill="none"
                            stroke="#FF4D6D"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}

                        {/* Active Day Indicator & Tooltip Badge */}
                        {chartMetrics.activePoint && (
                          <g className="transition-all duration-300 pointer-events-none">
                            <line
                              x1={chartMetrics.activePoint.x}
                              y1={Math.max(10, chartMetrics.activePoint.y - 4)}
                              x2={chartMetrics.activePoint.x}
                              y2="190"
                              stroke="#FF4D6D"
                              strokeWidth="1.2"
                              strokeDasharray="3 3"
                              opacity="0.5"
                            />
                            {(() => {
                              const badgeW = 78;
                              const badgeH = 26;
                              const badgeX = Math.max(25, Math.min(chartMetrics.activePoint.x - badgeW / 2, 630 - badgeW));
                              const badgeY = Math.max(4, chartMetrics.activePoint.y - 32);
                              const revNum = Number(chartMetrics.activePoint.revenue || 0);
                              const formattedRev =
                                revNum >= 1000
                                  ? `৳${(revNum / 1000).toFixed(1).replace('.0', '')}k`
                                  : `৳${revNum.toLocaleString()}`;

                              return (
                                <g>
                                  <rect
                                    x={badgeX}
                                    y={badgeY}
                                    width={badgeW}
                                    height={badgeH}
                                    rx="8"
                                    fill="#171136"
                                    className="drop-shadow-md"
                                  />
                                  <text
                                    x={badgeX + badgeW / 2}
                                    y={badgeY + 17}
                                    fontFamily="inherit"
                                    fontSize="11"
                                    fontWeight="800"
                                    fill="#FFFFFF"
                                    textAnchor="middle"
                                  >
                                    {formattedRev}
                                  </text>
                                </g>
                              );
                            })()}
                          </g>
                        )}

                        {/* Data Points */}
                        {chartMetrics.points.map((pt: any, i: number) => {
                          const isHovered = chartMetrics.activeIdx === i;
                          return (
                            <g
                              key={i}
                              className="cursor-pointer"
                              onMouseEnter={() => setHoveredChartPoint(i)}
                              onMouseLeave={() => setHoveredChartPoint(null)}
                            >
                              {/* Invisible larger hover trigger area */}
                              <rect
                                x={pt.x - 20}
                                y="0"
                                width="40"
                                height="220"
                                fill="transparent"
                              />
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isHovered ? "5.5" : "4.5"}
                                fill={isHovered ? "#FF4D6D" : "#FFFFFF"}
                                stroke="#FF4D6D"
                                strokeWidth={isHovered ? "2.5" : "3"}
                                className="transition-all duration-200"
                              />
                              <text
                                x={pt.x}
                                y="214"
                                fontFamily="inherit"
                                fontSize="11"
                                fontWeight={isHovered ? "800" : "600"}
                                fill={isHovered ? "#FF4D6D" : "#736E9B"}
                                textAnchor="middle"
                                className="transition-colors"
                              >
                                {pt.day}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Top Selling Products Card */}
                <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-[22px] border border-[#EAE3F7] p-6 shadow-[0_4px_25px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base sm:text-[16.5px] text-[#171136]">
                        Top selling products
                      </h2>
                      <button
                        onClick={() => navigateTo("products-all")}
                        className="text-xs font-bold text-[#FF4D6D] hover:underline cursor-pointer"
                      >
                        View all
                      </button>
                    </div>

                    <div className="space-y-4">
                      {dynamicTopSelling.map((prod: any, idx: number) => (
                        <div key={prod.id || idx} className="space-y-1.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center p-1 shrink-0 border border-black/5 overflow-hidden"
                              style={{ backgroundColor: prod.bg || "#FFEAF0" }}
                            >
                              <img
                                src={prod.image || "/images/figure-samurai-red.svg"}
                                alt={prod.name}
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = "/images/figure-samurai-red.svg";
                                }}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <h4 className="font-[family-name:var(--font-display)] font-extrabold text-[13px] text-[#171136] truncate">
                                  {prod.name}
                                </h4>
                                <span className="font-[family-name:var(--font-display)] font-extrabold text-[12.5px] text-[#171136] font-mono shrink-0 ml-2">
                                  {prod.revenue}
                                </span>
                              </div>
                              <p className="text-[10.5px] text-[#736E9B]">
                                {prod.category} · {prod.sold}
                              </p>
                            </div>
                          </div>
                          {/* Progress track & fill bar */}
                          <div className="w-full bg-[#F0EBFA] h-1.5 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#FF4D6D] transition-all duration-500"
                              style={{ width: `${Math.min(100, Math.max(10, prod.percent || 50))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Orders Card */}
              <div className="bg-white rounded-[22px] border border-[#EAE3F7] p-6 shadow-[0_4px_25px_rgba(23,17,54,0.04)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base sm:text-[16.5px] text-[#171136]">
                    Recent orders
                  </h2>

                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => {
                        setOrdersMenuOpen(true);
                        setActiveNav("orders-all");
                      }}
                      className="px-4 py-1.5 rounded-full bg-[#F6F1FF] border border-[#EAE3F7] text-xs font-semibold text-[#3B3468] hover:bg-[#EFE9FF] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <IconFilter className="w-3.5 h-3.5 text-[#736E9B]" />
                      <span>Filter</span>
                    </button>
                    <button
                      onClick={() => {
                        setOrdersMenuOpen(true);
                        setActiveNav("orders-all");
                      }}
                      className="px-4 py-1.5 rounded-full bg-[#171136] hover:bg-[#251c4a] text-white text-xs font-bold transition-all cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EAE3F7] text-[10.5px] font-bold text-[#736E9B] uppercase tracking-wider">
                        <th className="pb-3 pr-4">ORDER</th>
                        <th className="pb-3 px-4">CUSTOMER</th>
                        <th className="pb-3 px-4">ITEMS</th>
                        <th className="pb-3 px-4">DATE</th>
                        <th className="pb-3 px-4">STATUS</th>
                        <th className="pb-3 px-4 text-right">TOTAL</th>
                        <th className="pb-3 pl-4 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5F1FB]">
                      {loading ? (
                        Array.from({ length: 5 }).map((_, i) => (
                          <tr key={i} className="animate-pulse">
                            <td className="py-4 pr-4">
                              <div className="h-3.5 w-16 bg-[#F0EBF8] rounded-md" />
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-[#F4F0FA] shrink-0" />
                                <div className="h-3.5 w-24 bg-[#F0EBF8] rounded-md" />
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="h-3.5 w-28 bg-[#F4F0FA] rounded-md" />
                            </td>
                            <td className="py-4 px-4">
                              <div className="h-3.5 w-20 bg-[#F4F0FA] rounded-md" />
                            </td>
                            <td className="py-4 px-4">
                              <div className="h-6 w-20 bg-[#F4F0FA] rounded-full" />
                            </td>
                            <td className="py-4 px-4 text-right">
                              <div className="h-3.5 w-14 bg-[#F0EBF8] rounded-md ml-auto" />
                            </td>
                            <td className="py-4 pl-4 text-right">
                              <div className="h-3.5 w-12 bg-[#F4F0FA] rounded-md ml-auto" />
                            </td>
                          </tr>
                        ))
                      ) : orders.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-sm text-[#736E9B]">
                            No orders placed yet.
                          </td>
                        </tr>
                      ) : (
                        orders.slice(0, 6).map((o: any) => {
                          const statusColorsMap: Record<string, { bg: string; text: string; dot: string; label: string }> = {
                            delivered: { bg: "#E7F8F0", text: "#2ECC8F", dot: "#2ECC8F", label: "Delivered" },
                            processing: { bg: "#FFF4D6", text: "#C08A00", dot: "#C08A00", label: "Processing" },
                            shipped: { bg: "#E7EDFF", text: "#3667D6", dot: "#3667D6", label: "Shipped" },
                            cancelled: { bg: "#FFE6EA", text: "#D2455C", dot: "#D2455C", label: "Cancelled" },
                          };
                          const statusColors = statusColorsMap[String(o.status || "").toLowerCase()] || { bg: "#FFF4D6", text: "#C08A00", dot: "#C08A00", label: o.status || "Processing" };

                          return (
                            <tr key={o.id} className="hover:bg-[#F9F7FD] transition-colors">
                              <td className="py-4 pr-4">
                                <span className="font-[family-name:var(--font-display)] font-extrabold text-[12.5px] text-[#FF4D6D]">
                                  #{o.order_number || `KS-${o.id}`}
                                </span>
                              </td>
                              <td className="py-4 px-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-full bg-[#EFE9FF] text-[#7B5CFF] flex items-center justify-center font-extrabold text-[11px] shrink-0">
                                    {(o.customer_name ? o.customer_name[0] : "C").toUpperCase()}
                                  </div>
                                  <span className="font-semibold text-xs text-[#171136]">
                                    {o.customer_name || "Valued Customer"}
                                  </span>
                                </div>
                              </td>
                              <td className="py-4 px-4 text-[#3B3468] font-medium text-xs">
                                {o.items_preview || (o.items && o.items[0]?.product_name ? `${o.items[0].product_name}${o.items.length > 1 ? ` + ${o.items.length - 1} more` : ""}` : o.items && o.items[0]?.name ? `${o.items[0].name}${o.items.length > 1 ? ` + ${o.items.length - 1} more` : ""}` : "Collector Items")}
                              </td>
                              <td className="py-4 px-4 text-[#736E9B] text-xs">
                                {o.created_at ? new Date(o.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Recently"}
                              </td>
                              <td className="py-4 px-4">
                                <span
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold"
                                  style={{ backgroundColor: statusColors.bg, color: statusColors.text }}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColors.dot }} />
                                  {statusColors.label}
                                </span>
                              </td>
                              <td className="py-4 px-4 text-right">
                                <span className="font-[family-name:var(--font-display)] font-extrabold text-[13.5px] text-[#171136] font-mono">
                                  ৳{Number(o.total_amount || 0).toFixed(2)}
                                </span>
                              </td>
                              <td className="py-4 pl-4 text-right">
                                <button
                                  onClick={() => {
                                    setSelectedOrder(o);
                                    navigateTo("orders-single", `/admin/orders/${o.id || o.order_number}`);
                                  }}
                                  className="text-xs font-bold text-[#FF4D6D] hover:underline cursor-pointer"
                                >
                                  Details ↗
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2) VIEW: PRODUCTS -> ALL PRODUCTS */}
          {/* ========================================================= */}
          {activeNav === "products-all" && (
            <div className="space-y-6">
              {/* Header & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
                    All Products
                  </h1>
                  <p className="text-xs sm:text-sm text-[#736E9B]">
                    Manage store catalog, regular/discount pricing, trade price (TP), and inventory stock
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={openNewProductForm}
                    className="bg-[#FF4D6D] hover:bg-[#ff3358] text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <IconPlus className="w-4 h-4" />
                    <span>Add New Product</span>
                  </button>
                </div>
              </div>

              {/* Warehouse Inventory Stock Summary Cards */}
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-white rounded-[22px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between animate-pulse"
                    >
                      <div className="flex items-start justify-between">
                        <div className="w-11 h-11 rounded-[14px] bg-[#F0EBF8]" />
                        <div className="w-20 h-5 rounded-full bg-[#F4F0FA]" />
                      </div>
                      <div className="mt-4 space-y-2">
                        <div className="w-36 h-3 bg-[#F0EBF8] rounded-md" />
                        <div className="w-28 h-7 bg-[#EAE3F7] rounded-lg" />
                        <div className="w-44 h-3 bg-[#F4F0FA] rounded-md mt-1" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {/* 1. Total Warehouse Stock Value (TP) */}
                  <div className="bg-white rounded-[22px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#059669] to-[#10B981] flex items-center justify-center text-white shadow-md shadow-[#059669]/20">
                        <IconWallet className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#059669] text-[10.5px] font-extrabold border border-emerald-200/60">
                        Trade Price (TP)
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="text-[11.5px] font-semibold text-[#736E9B]">
                        Warehouse Stock Value (TP)
                      </p>
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block mt-0.5">
                        ৳{inventoryStockMetrics.totalWarehouseTradeValue.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                      </span>
                      <p className="text-[10.5px] text-[#736E9B] mt-1.5 flex items-center gap-1">
                        <span>Total cost for <strong>{inventoryStockMetrics.totalStockUnits.toLocaleString()}</strong> units in warehouse</span>
                      </p>
                    </div>
                  </div>

                  {/* 2. Total Warehouse Units */}
                  <div className="bg-white rounded-[22px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#6B3BF7] to-[#B14BE8] flex items-center justify-center text-white shadow-md shadow-[#6B3BF7]/20">
                        <IconBox className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#F4F1FD] text-[#7B5CFF] text-[10.5px] font-extrabold border border-[#EAE3F7]">
                        {products.length} Products
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="text-[11.5px] font-semibold text-[#736E9B]">
                        Total Inventory Units
                      </p>
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block mt-0.5">
                        {inventoryStockMetrics.totalStockUnits.toLocaleString("en-US")} <span className="text-sm font-bold text-[#736E9B]">units</span>
                      </span>
                      <p className="text-[10.5px] text-[#736E9B] mt-1.5 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0FA968]" />
                        <span>{inventoryStockMetrics.activeCount} active catalog listings</span>
                      </p>
                    </div>
                  </div>

                  {/* 3. Total Selling / Retail Value */}
                  <div className="bg-white rounded-[22px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#FF4D6D] to-[#FF758F] flex items-center justify-center text-white shadow-md shadow-[#FF4D6D]/20">
                        <IconDollar className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#FFEAF0] text-[#FF4D6D] text-[10.5px] font-extrabold border border-[#FFD5DF]">
                        Retail
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="text-[11.5px] font-semibold text-[#736E9B]">
                        Est. Retail Stock Value
                      </p>
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block mt-0.5">
                        ৳{inventoryStockMetrics.totalWarehouseRetailValue.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                      </span>
                      <p className="text-[10.5px] text-[#059669] font-bold mt-1.5 flex items-center gap-1">
                        <span>+৳{inventoryStockMetrics.estimatedProfitMargin.toLocaleString("en-US", { maximumFractionDigits: 0 })} gross margin</span>
                      </p>
                    </div>
                  </div>

                  {/* 4. Stock Availability Health */}
                  <div className="bg-white rounded-[22px] p-5 border border-[#EAE3F7] shadow-[0_4px_20px_rgba(23,17,54,0.04)] flex flex-col justify-between">
                    <div className="flex items-start justify-between">
                      <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#FF9F43] to-[#FFC93C] flex items-center justify-center text-white shadow-md shadow-[#FF9F43]/20">
                        <IconTarget className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10.5px] font-extrabold border border-amber-200">
                        Stock Health
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="text-[11.5px] font-semibold text-[#736E9B]">
                        Inventory Status
                      </p>
                      <span className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-[25px] text-[#171136] tracking-tight block mt-0.5">
                        {inventoryStockMetrics.inStockCount} <span className="text-sm font-bold text-[#736E9B]">In Stock</span>
                      </span>
                      <p className="text-[10.5px] text-[#736E9B] mt-1.5 flex items-center gap-1.5">
                        {inventoryStockMetrics.outOfStockCount > 0 ? (
                          <span className="text-[#FF4D6D] font-bold">
                            ● {inventoryStockMetrics.outOfStockCount} out of stock
                          </span>
                        ) : (
                          <span className="text-[#059669] font-bold">
                            ✓ All items have stock
                          </span>
                        )}
                        {inventoryStockMetrics.lowStockCount > 0 && (
                          <span className="text-amber-600 font-semibold">
                            · {inventoryStockMetrics.lowStockCount} low
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Bulk Action Toolbar */}
              {selectedProductIds.length > 0 && (
                <div className="bg-white border-2 border-[#7B5CFF]/30 p-3.5 sm:p-4 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="w-7 h-7 rounded-xl bg-[#7B5CFF] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                      {selectedProductIds.length}
                    </span>
                    <span className="text-xs font-bold text-[#171136]">
                      product{selectedProductIds.length > 1 ? "s" : ""} selected
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={clearProductSelection}
                      className="px-3 py-1.5 rounded-xl border border-[#EAE3F7] text-xs font-bold text-[#736E9B] hover:bg-[#F8F6FD] transition-colors cursor-pointer"
                    >
                      Deselect
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBulkDeleteConfirm(true)}
                      className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <IconTrash className="w-3.5 h-3.5" />
                      <span>Delete Selected ({selectedProductIds.length})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Filter Bar */}
              {loading ? (
                <div className="bg-white p-4 rounded-2xl border border-[#EAE3F7] flex flex-wrap items-center justify-between gap-3 shadow-xs animate-pulse">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="w-14 h-3.5 bg-[#F0EBF8] rounded-md" />
                    <div className="w-36 h-8 bg-[#F4F0FA] rounded-xl" />
                    <div className="w-12 h-3.5 bg-[#F0EBF8] rounded-md ml-2" />
                    <div className="w-32 h-8 bg-[#F4F0FA] rounded-xl" />
                  </div>
                  <div className="w-48 h-3.5 bg-[#F0EBF8] rounded-md" />
                </div>
              ) : (
                <div className="bg-white p-4 rounded-2xl border border-[#EAE3F7] flex flex-wrap items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#736E9B]">Category:</span>
                    <select
                      value={productCategoryFilter}
                      onChange={(e) => setProductCategoryFilter(e.target.value)}
                      className="bg-[#F8F6FD] border border-[#EAE3F7] text-xs font-semibold rounded-xl px-3 py-1.5 text-[#171136] focus:outline-none focus:border-[#FF4D6D]"
                    >
                      <option value="all">All Categories ({products.length})</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>

                    <span className="text-xs font-bold text-[#736E9B] ml-2">Status:</span>
                    <select
                      value={productStatusFilter}
                      onChange={(e) => setProductStatusFilter(e.target.value)}
                      className="bg-[#F8F6FD] border border-[#EAE3F7] text-xs font-semibold rounded-xl px-3 py-1.5 text-[#171136] focus:outline-none focus:border-[#FF4D6D]"
                    >
                      <option value="all">All Statuses ({products.length})</option>
                      <option value="active">Active ({products.filter((p) => p.is_active !== false).length})</option>
                      <option value="inactive">Inactive / Hidden ({products.filter((p) => p.is_active === false).length})</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[#736E9B] font-semibold">
                    <span>
                      Showing <strong className="text-[#171136]">{filteredProducts.length > 0 ? (currentProductPage - 1) * PRODUCTS_PER_PAGE + 1 : 0}</strong> - <strong className="text-[#171136]">{Math.min(currentProductPage * PRODUCTS_PER_PAGE, filteredProducts.length)}</strong> of <strong className="text-[#171136]">{filteredProducts.length}</strong> products
                    </span>
                  </div>
                </div>
              )}

              {/* Products Table */}
              <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EAE3F7] text-[#8A84A6]">
                        <th className="py-3.5 pl-3 pr-2 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={isAllPageSelected}
                            ref={(el) => {
                              if (el) el.indeterminate = isSomePageSelected;
                            }}
                            onChange={toggleSelectAllPage}
                            className="w-4 h-4 rounded-md border-[#D9CEEE] text-[#7B5CFF] focus:ring-[#7B5CFF] cursor-pointer"
                            title="Select / Unselect all on this page"
                          />
                        </th>
                        <th className="py-3.5 px-3 font-semibold text-left min-w-[240px]">Product & SKU</th>
                        <th className="py-3.5 px-3 font-semibold text-left whitespace-nowrap">Category</th>
                        <th className="py-3.5 px-3 font-semibold text-left whitespace-nowrap">Regular Price</th>
                        <th className="py-3.5 px-3 font-semibold text-left whitespace-nowrap">Discounted Price</th>
                        <th className="py-3.5 px-3 font-semibold text-left whitespace-nowrap">Trade Price (TP)</th>
                        <th className="py-3.5 px-3 font-semibold text-left whitespace-nowrap">Stock</th>
                        <th className="py-3.5 px-3 font-semibold text-left whitespace-nowrap">Stock Value (TP)</th>
                        <th className="py-3.5 px-3 font-semibold text-center whitespace-nowrap">Discount</th>
                        <th className="py-3.5 px-3 font-semibold text-center whitespace-nowrap">Status</th>
                        <th className="py-3.5 pl-3 pr-4 font-semibold text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EBF8]">
                      {loading ? (
                        Array.from({ length: 8 }).map((_, i) => (
                          <tr key={i} className="animate-pulse">
                            <td className="py-3.5 pl-3 pr-2 w-10 text-center">
                              <div className="w-4 h-4 bg-[#F0EBF8] rounded-md mx-auto" />
                            </td>
                            <td className="py-3.5 px-3 text-left">
                              <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl bg-[#F0EBF8] shrink-0" />
                                <div className="space-y-1.5 min-w-0 flex-1">
                                  <div className="h-3.5 bg-[#EAE3F7] rounded-md w-40 sm:w-52" />
                                  <div className="h-2.5 bg-[#F4F0FA] rounded-md w-24" />
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="h-5 w-20 bg-[#F4F0FA] rounded-full" />
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="h-3.5 w-16 bg-[#F0EBF8] rounded-md" />
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="h-3.5 w-16 bg-[#F0EBF8] rounded-md" />
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="h-3.5 w-16 bg-[#F0EBF8] rounded-md" />
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="h-5 w-14 bg-[#F4F0FA] rounded-full" />
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="h-5 w-20 bg-[#F4F0FA] rounded-md" />
                            </td>
                            <td className="py-3.5 px-3 text-center">
                              <div className="h-5 w-12 bg-[#F4F0FA] rounded-full mx-auto" />
                            </td>
                            <td className="py-3.5 px-3 text-center">
                              <div className="h-5 w-16 bg-[#F4F0FA] rounded-full mx-auto" />
                            </td>
                            <td className="py-3.5 pl-3 pr-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <div className="w-7 h-7 bg-[#F4F0FA] rounded-lg" />
                                <div className="w-7 h-7 bg-[#F4F0FA] rounded-lg" />
                                <div className="w-7 h-7 bg-[#F4F0FA] rounded-lg" />
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : paginatedProducts.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="py-12 text-center text-[#736E9B]">
                            <div className="flex flex-col items-center justify-center gap-2">
                              <IconBox className="w-8 h-8 text-[#8A84A6]" />
                              <p className="font-bold text-sm text-[#171136]">No products found</p>
                              <p className="text-xs">Try clearing your search or category filter.</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        paginatedProducts.map((p) => {
                          const isSelected = selectedProductIds.includes(p.id);
                          const reg = p.regularPrice || p.originalPrice || "—";
                          const disc = p.discountedPrice || p.price || "—";
                          const tp = p.tradePrice || "—";
                          const discountBadge = p.discountPercent ? `${p.discountPercent}% OFF` : null;
                          const truncatedName = p.name ? (p.name.length > 40 ? `${p.name.slice(0, 40)}...` : p.name) : "Unnamed Product";
                          const itemStock = typeof p.stock === "number" ? p.stock : (parsePrice(String(p.stock)) || 0);
                          const itemTp = parsePrice(p.tradePrice || (p as any).trade_price);
                          const itemStockValue = itemTp * itemStock;

                          return (
                            <tr
                              key={p.id}
                              className={`transition-colors ${
                                isSelected ? "bg-[#F6F1FF]/60 hover:bg-[#F6F1FF]" : "hover:bg-[#F8F6FD]"
                              }`}
                            >
                              <td className="py-3.5 pl-3 pr-2 w-10 text-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectProduct(p.id)}
                                  className="w-4 h-4 rounded-md border-[#D9CEEE] text-[#7B5CFF] focus:ring-[#7B5CFF] cursor-pointer"
                                />
                              </td>
                              <td className="py-3.5 px-3 text-left">
                                <div className="flex items-center gap-3">
                                  <div className="w-12 h-12 rounded-xl bg-[#F6F1FF] flex items-center justify-center overflow-hidden shrink-0 border border-[#EAE3F7]">
                                    <Image
                                      src={getMediaUrl(p.image || p.image_file)}
                                      alt={p.name}
                                      width={40}
                                      height={40}
                                      className="object-contain max-h-10 max-w-10"
                                      unoptimized
                                    />
                                  </div>
                                  <div className="min-w-0 max-w-[280px]">
                                    <p className="font-extrabold text-[#171136] text-sm leading-tight" title={p.name}>
                                      {truncatedName}
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                      {p.productType === "grouped" && (
                                        <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#EFE9FF] text-[#7B5CFF] uppercase tracking-wide shrink-0">
                                          Bundle · {p.groupItems?.length ?? 0} items
                                        </span>
                                      )}
                                      <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-[#F0EBF8] text-[#5C5478] font-bold shrink-0">
                                        {p.sku || p.id}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-left whitespace-nowrap">
                                <span className="px-2.5 py-1 bg-[#F6F1FF] text-[#7B5CFF] text-[11px] font-bold rounded-lg capitalize">
                                  {p.category}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-left whitespace-nowrap">
                                <span className="text-[11.5px] text-[#8A84A6] line-through font-semibold">
                                  {reg}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-left whitespace-nowrap">
                                <span className="font-extrabold text-[#171136] text-sm">
                                  {disc}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-left whitespace-nowrap">
                                <span className="font-bold text-[#059669] text-xs bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                                  {tp}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 text-left whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                                    (p.stock ?? 0) > 10
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-red-50 text-red-700"
                                  }`}
                                >
                                  {p.productType === "grouped"
                                    ? `${p.stock ?? 0} bundles available`
                                    : `${p.stock ?? 0} in stock`}
                                </span>
                                {p.productType !== "grouped" && (
                                  <button
                                    type="button"
                                    onClick={() => setLotModalProduct(p)}
                                    className="mt-1 flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-[#7B5CFF]/10 hover:bg-[#7B5CFF]/20 text-[#7B5CFF] border border-[#7B5CFF]/25 transition-all cursor-pointer"
                                    title="Manage FIFO inventory batches & automatic price transitions"
                                  >
                                    <IconLayers className="w-3 h-3 shrink-0" />
                                    <span>{p.hasLots ? `FIFO (${p.lotsCount || 1} Lots)` : "FIFO Lots"}</span>
                                  </button>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-left whitespace-nowrap">
                                <div className="flex flex-col">
                                  <span className="font-extrabold text-[#059669] text-xs bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-lg w-fit">
                                    ৳{itemStockValue.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                                  </span>
                                  <span className="text-[10px] text-[#736E9B] mt-0.5 font-medium">
                                    {itemStock} × {itemTp > 0 ? `৳${itemTp.toLocaleString()}` : "৳0"}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                {discountBadge ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FF4D6D] text-white shadow-xs">
                                    {discountBadge}
                                  </span>
                                ) : (
                                  <span className="text-[#8A84A6]">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const newActive = !(p.is_active !== false);
                                    const res = await toggleProductActive(p.id, newActive);
                                    if (res.success) {
                                      showToast(`✓ "${p.name}" is now ${newActive ? "ACTIVE" : "INACTIVE"}`);
                                      setProducts((prev) =>
                                        prev.map((item) => (item.id === p.id ? { ...item, is_active: newActive } : item))
                                      );
                                    } else {
                                      alert("Failed to update product status: " + (res.error || "Unknown error"));
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all hover:scale-105 active:scale-95 ${
                                    p.is_active !== false
                                      ? "bg-[#E9FBF3] text-[#0FA968] hover:bg-[#d5f7e7]"
                                      : "bg-[#FFF0F4] text-[#FF4D6D] hover:bg-[#ffe0e8]"
                                  }`}
                                  title={p.is_active !== false ? "Click to deactivate product" : "Click to activate product"}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      p.is_active !== false ? "bg-[#0FA968]" : "bg-[#FF4D6D]"
                                    }`}
                                  />
                                  <span>{p.is_active !== false ? "Active" : "Inactive"}</span>
                                </button>
                              </td>
                              <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-2">
                                  {p.productType !== "grouped" && (
                                    <button
                                      type="button"
                                      onClick={() => setLotModalProduct(p)}
                                      className="p-1.5 rounded-lg text-[#7B5CFF] hover:bg-[#EFE9FF] transition-colors cursor-pointer"
                                      title="Manage FIFO Inventory Batches / Lots"
                                    >
                                      <IconLayers className="w-4 h-4" />
                                    </button>
                                  )}
                                  <Link
                                    href={`/product/${p.slug || p.id}`}
                                    target="_blank"
                                    className="p-1.5 rounded-lg text-[#736E9B] hover:text-[#171136] hover:bg-[#F6F1FF] transition-colors"
                                    title="View on Store"
                                  >
                                    <IconStore className="w-4 h-4" />
                                  </Link>
                                  <button
                                    onClick={() => openEditProductForm(p)}
                                    className="p-1.5 rounded-lg text-[#7B5CFF] hover:bg-[#EFE9FF] transition-colors cursor-pointer"
                                    title="Edit Product"
                                  >
                                    <IconEdit className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => setDeletingProduct(p)}
                                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                                    title="Delete Product"
                                  >
                                    <IconTrash className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls (20 Products per page) */}
                {loading ? (
                  <div className="pt-6 border-t border-[#F0EBF8] flex flex-col sm:flex-row items-center justify-between gap-4 animate-pulse">
                    <div className="w-36 h-3.5 bg-[#F0EBF8] rounded-md" />
                    <div className="flex items-center gap-1.5">
                      <div className="w-8 h-8 rounded-xl bg-[#F4F0FA]" />
                      <div className="w-8 h-8 rounded-xl bg-[#F0EBF8]" />
                      <div className="w-8 h-8 rounded-xl bg-[#F4F0FA]" />
                    </div>
                  </div>
                ) : totalProductPages > 1 ? (
                  <div className="pt-6 border-t border-[#F0EBF8] flex flex-col sm:flex-row items-center justify-between gap-4">
                    <span className="text-xs text-[#736E9B] font-semibold order-2 sm:order-1">
                      Page <strong className="text-[#171136]">{currentProductPage}</strong> of <strong className="text-[#171136]">{totalProductPages}</strong>
                    </span>

                    <div className="flex items-center gap-1.5 order-1 sm:order-2">
                      <button
                        type="button"
                        onClick={() => setProductPage((p) => Math.max(1, p - 1))}
                        disabled={currentProductPage <= 1}
                        className="p-2 rounded-xl border border-[#EAE3F7] text-[#736E9B] hover:text-[#171136] hover:bg-[#F8F6FD] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                        title="Previous Page"
                      >
                        <IconChevronLeft className="w-4 h-4" />
                      </button>

                      {Array.from({ length: totalProductPages }, (_, i) => i + 1).map((pg) => {
                        // Display sliding page window
                        if (
                          pg === 1 ||
                          pg === totalProductPages ||
                          (pg >= currentProductPage - 2 && pg <= currentProductPage + 2)
                        ) {
                          return (
                            <button
                              key={pg}
                              type="button"
                              onClick={() => setProductPage(pg)}
                              className={`w-8 h-8 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                                currentProductPage === pg
                                  ? "bg-[#7B5CFF] text-white shadow-xs"
                                  : "border border-[#EAE3F7] text-[#5C5478] hover:bg-[#F8F6FD] hover:text-[#171136]"
                              }`}
                            >
                              {pg}
                            </button>
                          );
                        }
                        if (pg === currentProductPage - 3 || pg === currentProductPage + 3) {
                          return (
                            <span key={pg} className="px-1 text-[#8A84A6] text-xs">
                              ...
                            </span>
                          );
                        }
                        return null;
                      })}

                      <button
                        type="button"
                        onClick={() => setProductPage((p) => Math.min(totalProductPages, p + 1))}
                        disabled={currentProductPage >= totalProductPages}
                        className="p-2 rounded-xl border border-[#EAE3F7] text-[#736E9B] hover:text-[#171136] hover:bg-[#F8F6FD] disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                        title="Next Page"
                      >
                        <IconChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2.5) VIEW: PRODUCTS -> ADD / EDIT PRODUCT FORM */}
          {/* ========================================================= */}
          {activeNav === "products-form" && (
            <div className="space-y-6 w-full">
              {/* Back button & Page Title */}
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    navigateTo("products-all");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#736E9B] hover:text-[#FF4D6D] transition-colors mb-2 cursor-pointer"
                >
                  <IconArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Products</span>
                </button>
                <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
                  {editingProduct ? `Edit Product: ${editingProduct.name}` : "Add New Product"}
                </h1>
                <p className="text-xs sm:text-sm text-[#736E9B] mt-1">
                  {editingProduct
                    ? "Update pricing, trade price, stock, and media catalog entry"
                    : "Fill in the details to create a new product listing"}
                </p>
              </div>

              <form onSubmit={handleSaveProduct} className="space-y-6 w-full">
                {/* 0a. Active toggle: checked = visible on the website, unchecked = hidden draft */}
                <label className="flex items-center gap-3 bg-white rounded-2xl px-5 py-4 border border-[#EAE3F7] shadow-xs w-full cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-5 h-5 rounded accent-[#FF4D6D] cursor-pointer"
                  />
                  <span className="font-bold text-sm text-[#171136]">Active</span>
                  <span className="text-xs text-[#736E9B]">
                    {formIsActive ? "Visible on the website" : "Hidden from the website (draft)"}
                  </span>
                </label>

                {/* 0b. Product Type Card */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3F7] shadow-xs space-y-3 w-full">
                  {(() => {
                    const usedIn = editingProduct
                      ? products.filter(
                          (bp) => bp.productType === "grouped" && bp.groupItems?.some((g) => g.childId === editingProduct.id)
                        )
                      : [];
                    const isGroupedDisabled = usedIn.length > 0 && formProductType !== "grouped";
                    return (
                      <>
                        <div>
                          <label
                            htmlFor="formProductTypeSelect"
                            className="block text-xs font-bold text-[#171136] mb-2 flex items-center gap-1.5"
                          >
                            <span>Product Type</span>
                            <span className="text-[#FF4D6D]">*</span>
                            <span
                              className="w-4 h-4 rounded-full border border-[#D9CEEE] text-[#8A84A6] text-[10px] font-bold inline-flex items-center justify-center cursor-help"
                              title="Choose how this product is sold (Simple or Grouped bundle)"
                            >
                              i
                            </span>
                          </label>
                          <div className="relative">
                            <select
                              id="formProductTypeSelect"
                              value={formProductType}
                              disabled={isGroupedDisabled}
                              onChange={(e) => setFormProductType(e.target.value as "simple" | "grouped")}
                              className="w-full bg-[#FAFAFC] hover:bg-white focus:bg-white border-2 border-[#EAE3F7] focus:border-[#FF4D6D] text-sm font-semibold text-[#171136] rounded-2xl px-4 py-3.5 outline-none transition-all appearance-none cursor-pointer pr-11 shadow-xs"
                            >
                              <option value="simple">Simple</option>
                              <option value="grouped" disabled={isGroupedDisabled}>
                                Grouped
                              </option>
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[#736E9B]">
                              <IconChevronDown className="w-4 h-4" />
                            </div>
                          </div>
                        </div>
                        {usedIn.length > 0 && formProductType !== "grouped" && (
                          <p className="text-[11px] font-bold text-[#E8590C]">
                            This product is part of {usedIn.map((b) => b.name).join(", ")}, so it can&apos;t become a grouped
                            product. Remove it from those bundles first.
                          </p>
                        )}
                        {editingProduct?.productType === "grouped" && formProductType === "simple" && (
                          <p className="text-[11px] font-bold text-[#E8590C]">
                            Switching back to Simple removes this bundle&apos;s items when you save. Set its own stock below.
                          </p>
                        )}
                      </>
                    );
                  })()}
                </div>

                {/* 1. Basic Information Card */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3F7] shadow-xs space-y-5 w-full">
                  <div className="flex items-center gap-3 pb-3 border-b border-[#F0EBF8]">
                    <div className="w-10 h-10 rounded-2xl bg-[#FFF0F4] text-[#FF4D6D] flex items-center justify-center shrink-0">
                      <IconEdit className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                        Basic Information
                      </h2>
                      <p className="text-xs text-[#736E9B]">Product title and full catalog description</p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label className="font-bold text-xs text-[#171136]">
                        Product Name <span className="text-[#FF4D6D]">*</span>
                      </label>
                      <span title="Primary title of the product in the storefront" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                        <IconInfo className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <input
                      name="name"
                      value={formName}
                      onChange={handleNameChange}
                      required
                      placeholder="e.g. Kingo Salted Almond Nuts 250gm"
                      className="w-full px-4 py-3 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-xs font-semibold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all"
                    />
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <label className="font-bold text-xs text-[#171136]">Description</label>
                      <span title="Comprehensive product narrative, details, and ingredients" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                        <IconInfo className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <RichTextEditor
                      key={editingProduct?.id || "new"}
                      name="description"
                      initialValue={editingProduct?.description || ""}
                      placeholder="Write a detailed product description, collectible lore, ingredients or specifications..."
                    />
                  </div>
                </div>

                {/* 1b. Bundle Contents Card (grouped products only) */}
                {formProductType === "grouped" && (
                  <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCD3F5] shadow-xs space-y-5 w-full">
                    <div className="flex items-center gap-3 pb-3 border-b border-[#F0EBF8]">
                      <div className="w-10 h-10 rounded-2xl bg-[#F4F1FD] text-[#7B5CFF] flex items-center justify-center shrink-0">
                        <IconLayers className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                          Bundle Contents
                        </h2>
                        <p className="text-xs text-[#736E9B]">Which products, and how many of each, make up one bundle</p>
                      </div>
                    </div>
                    <ProductBundleBuilder
                      products={products}
                      lines={formGroupItems}
                      onChange={setFormGroupItems}
                      excludeId={editingProduct?.id}
                      bundlePrice={parsePrice(formDiscountedPrice)}
                      onUseTotalAsRegularPrice={(total) => setFormRegularPrice(total.toFixed(2))}
                    />
                  </div>
                )}

                {/* 2. Organization & Taxonomy Card */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3F7] shadow-xs space-y-5 w-full">
                  <div className="flex items-center gap-3 pb-3 border-b border-[#F0EBF8]">
                    <div className="w-10 h-10 rounded-2xl bg-[#F4F1FD] text-[#7B5CFF] flex items-center justify-center shrink-0">
                      <IconFolder className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                        Organization & Taxonomy
                      </h2>
                      <p className="text-xs text-[#736E9B]">
                        Categorize product with distinct Auto-Generated SKU and SEO URL Slug
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    <div className="lg:col-span-2">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          Category <span className="text-[#FF4D6D]">*</span>
                        </label>
                        <span title="Pick any category, subcategory, or sub-subcategory" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                          <IconInfo className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <CategoryTreePicker categories={categoryTree} value={formCategory} onChange={setFormCategory} />
                    </div>

                    {/* Auto-generated SKU Field */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <label className="font-bold text-xs text-[#171136]">
                            SKU (Auto Generated) <span className="text-[#FF4D6D]">*</span>
                          </label>
                          <span title="Unique stock keeping unit code" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                            <IconInfo className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormSku(generateRandomSku(formName))}
                          className="text-[11px] font-bold text-[#7B5CFF] hover:underline cursor-pointer flex items-center gap-0.5"
                          title="Generate new SKU"
                        >
                          <IconRefresh className="w-3 h-3" />
                          <span>Generate</span>
                        </button>
                      </div>
                      <input
                        name="sku"
                        value={formSku}
                        onChange={(e) => setFormSku(e.target.value)}
                        required
                        placeholder="e.g. KS-KINGO-8492"
                        className="w-full px-4 py-3 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white font-mono text-xs font-bold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all"
                      />
                    </div>

                    {/* Auto-generated URL Slug Field */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          URL Slug (Auto Generated) <span className="text-[#FF4D6D]">*</span>
                        </label>
                        <span title="Product URL slug for SEO routing" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                          <IconInfo className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <input
                        name="slug"
                        value={formSlug}
                        onChange={(e) => setFormSlug(e.target.value)}
                        required
                        disabled={!!editingProduct}
                        placeholder="e.g. kingo-salted-almond-nuts-250gm"
                        className="w-full px-4 py-3 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white font-mono text-xs font-semibold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all disabled:opacity-60"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Pricing & Stock Inventory Card (4 Dedicated Fields) */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3F7] shadow-xs space-y-5 w-full">
                  <div className="flex items-center justify-between pb-3 border-b border-[#F0EBF8] flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-[#EAFBF3] text-[#059669] flex items-center justify-center shrink-0">
                        <IconDollar className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                          Pricing & Stock Inventory
                        </h2>
                        <p className="text-xs text-[#736E9B]">
                          Configure Regular Price, Discounted Selling Price, TP (Trade Price), and Stock Quantity
                        </p>
                      </div>
                    </div>

                    {/* Live Calculated Discount Percentage Badge */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#736E9B]">Calculated Discount:</span>
                      {calculatedDiscountPercent > 0 ? (
                        <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#FF4D6D] text-white shadow-xs animate-in zoom-in-90">
                          {calculatedDiscountPercent}% OFF
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F0EBF8] text-[#736E9B]">
                          No discount
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {/* 1) Regular Price */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          1) Regular Price (৳) <span className="text-[#FF4D6D]">*</span>
                        </label>
                        <span title="Original MSRP / List price before discount" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                          <IconInfo className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <input
                        name="regularPrice"
                        value={formRegularPrice}
                        onChange={(e) => setFormRegularPrice(e.target.value)}
                        required
                        placeholder="46.00"
                        className="w-full px-4 py-3 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-xs font-bold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all"
                      />
                    </div>

                    {/* 2) Discounted Price */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          2) Discounted Price (৳) <span className="text-[#FF4D6D]">*</span>
                        </label>
                        <span title="Final customer selling price in Bangladeshi Taka" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                          <IconInfo className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <input
                        name="discountedPrice"
                        value={formDiscountedPrice}
                        onChange={(e) => setFormDiscountedPrice(e.target.value)}
                        required
                        placeholder="34.99"
                        className="w-full px-4 py-3 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-xs font-extrabold text-[#FF4D6D] focus:outline-none focus:border-[#FF4D6D] transition-all"
                      />
                    </div>

                    {/* 3) Trade Price (TP) */}
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          3) TP (Trade Price ৳) <span className="text-[#FF4D6D]">*</span>
                        </label>
                        <span
                          title={
                            formProductType === "grouped"
                              ? "Trade price is auto-calculated from the sum of constituent sample products' TP and cannot be manually edited."
                              : "Trade / Wholesale purchase price from supplier"
                          }
                          className="text-[#8A84A6] hover:text-[#171136] cursor-help"
                        >
                          <IconInfo className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <div className="relative">
                        <input
                          name="tradePrice"
                          value={
                            formProductType === "grouped"
                              ? calculatedGroupTradePrice > 0
                                ? calculatedGroupTradePrice.toFixed(2)
                                : "0.00"
                              : formTradePrice
                          }
                          onChange={(e) => {
                            if (formProductType !== "grouped") {
                              setFormTradePrice(e.target.value);
                            }
                          }}
                          readOnly={formProductType === "grouped"}
                          required
                          placeholder="28.00"
                          className={`w-full px-4 py-3 rounded-2xl border text-xs font-bold transition-all ${
                            formProductType === "grouped"
                              ? "border-[#DCD3F5] bg-[#F4F1FD] text-[#5C5478] cursor-not-allowed select-none"
                              : "border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-[#059669] focus:outline-none focus:border-[#059669]"
                          }`}
                        />
                        {formProductType === "grouped" && (
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#7B5CFF]/15 text-[#7B5CFF] pointer-events-none">
                            Auto (Sum TP)
                          </span>
                        )}
                      </div>
                      {formProductType === "grouped" && (
                        <p className="text-[10.5px] text-[#736E9B] mt-1">
                          Auto-calculated sum of constituent items&apos; TP. Not editable.
                        </p>
                      )}
                    </div>

                    {/* 4) Stock Quantity (simple) / derived availability (grouped) */}
                    {formProductType === "grouped" ? (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="font-bold text-xs text-[#171136]">4) Stock</label>
                        </div>
                        <div className="w-full px-4 py-3 rounded-2xl border border-dashed border-[#D9CEEE] bg-[#F8F6FD] text-xs font-bold text-[#736E9B]">
                          Calculated from the bundle&apos;s items
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <label className="font-bold text-xs text-[#171136]">
                            4) Stock Quantity <span className="text-[#FF4D6D]">*</span>
                          </label>
                          <span title="Available inventory units in warehouse" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                            <IconInfo className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <input
                          type="number"
                          name="stock"
                          value={formStock}
                          onChange={(e) => setFormStock(e.target.value === "" ? "" : Number(e.target.value))}
                          placeholder="e.g. 50"
                          required
                          min={0}
                          className="w-full px-4 py-3 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-xs font-bold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all"
                        />
                        {editingProduct && (
                          <div className="mt-2.5 p-3 rounded-2xl bg-gradient-to-r from-[#FAF8FD] to-[#FFF5F7] border border-[#EAE3F7] flex items-center justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#171136]">
                                <IconLayers className="w-3.5 h-3.5 text-[#7B5CFF]" />
                                <span>FIFO Lot & Batch Management</span>
                              </div>
                              <p className="text-[10.5px] text-[#736E9B]">
                                Restock batches with their own TP and MRP with automatic price transitions.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setLotModalProduct(editingProduct)}
                              className="px-3 py-1.5 rounded-xl bg-[#7B5CFF] hover:bg-[#6A49F2] text-white text-xs font-bold shrink-0 cursor-pointer transition-all shadow-xs"
                            >
                              Manage Lots
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Product Media & Gallery Card (Local File Uploads) */}
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3F7] shadow-xs space-y-6 w-full">
                  <div className="flex items-center gap-3 pb-3 border-b border-[#F0EBF8]">
                    <div className="w-10 h-10 rounded-2xl bg-[#EAF7FF] text-[#0099FF] flex items-center justify-center shrink-0">
                      <IconPhoto className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                        Product Media & Image Gallery
                      </h2>
                      <p className="text-xs text-[#736E9B]">
                        Upload primary showcase image and multiple gallery photos directly from your computer
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Primary Image Upload Field */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <label className="font-bold text-xs text-[#171136]">
                            Primary Product Image <span className="text-[#FF4D6D]">*</span>
                          </label>
                          <span title="Main showcase photo displayed in product card and header" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                            <IconInfo className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        {primaryPreviewUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setPrimaryFile(null);
                              setPrimaryPreviewUrl(null);
                            }}
                            className="text-[11px] font-bold text-red-500 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="border-2 border-dashed border-[#EAE3F7] hover:border-[#FF4D6D] rounded-2xl p-4 bg-[#FAF8FD] transition-colors flex flex-col items-center justify-center min-h-[160px] relative overflow-hidden">
                        {primaryPreviewUrl ? (
                          <div className="flex flex-col items-center gap-3 w-full">
                            <div className="w-32 h-32 rounded-2xl bg-white p-2 shadow-xs border border-[#EAE3F7] flex items-center justify-center overflow-hidden">
                              <Image
                                src={primaryPreviewUrl}
                                alt="Primary Preview"
                                width={110}
                                height={110}
                                className="object-contain max-h-28"
                                unoptimized
                              />
                            </div>
                            <label
                              htmlFor="primary-image-input"
                              className="px-4 py-1.5 rounded-xl bg-white border border-[#EAE3F7] text-xs font-bold text-[#7B5CFF] hover:bg-[#F6F1FF] transition-all cursor-pointer shadow-xs"
                            >
                              Choose Different File
                            </label>
                          </div>
                        ) : (
                          <label
                            htmlFor="primary-image-input"
                            className="flex flex-col items-center justify-center cursor-pointer p-4 text-center w-full"
                          >
                            <div className="w-12 h-12 rounded-2xl bg-white shadow-xs border border-[#EAE3F7] flex items-center justify-center text-[#7B5CFF] mb-2">
                              <IconPhoto className="w-6 h-6" />
                            </div>
                            <span className="font-extrabold text-xs text-[#171136]">
                              Click to select primary image
                            </span>
                            <span className="text-[11px] text-[#736E9B] mt-0.5">
                              Upload PNG, JPG, SVG or WebP from your computer
                            </span>
                          </label>
                        )}
                        <input
                          id="primary-image-input"
                          type="file"
                          accept="image/*,.svg,image/svg+xml"
                          onChange={handlePrimaryFileChange}
                          className="hidden"
                        />
                      </div>
                    </div>

                    {/* Image Gallery Multi-Upload Field (Max 4 photos) */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <label className="font-bold text-xs text-[#171136]">
                            Product Image Gallery (Max 4 photos)
                          </label>
                          <span title="Showcase up to 4 additional gallery photos for angles, close-ups, and box contents" className="text-[#8A84A6] hover:text-[#171136] cursor-help">
                            <IconInfo className="w-3.5 h-3.5" />
                          </span>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ml-1 ${
                            existingGalleryImages.length + galleryFiles.length >= 4
                              ? "bg-amber-100 text-amber-800"
                              : "bg-[#F4F1FD] text-[#7B5CFF]"
                          }`}>
                            {existingGalleryImages.length + galleryFiles.length}/4 photos {existingGalleryImages.length + galleryFiles.length >= 4 ? "(Max reached)" : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {(existingGalleryImages.length > 0 || galleryFiles.length > 0) && (
                            <button
                              type="button"
                              onClick={() => {
                                // Mark all existing as deleted
                                existingGalleryImages.forEach((g) => {
                                  if (g.id) setDeletedGalleryImageIds((prev) => [...prev, g.id]);
                                });
                                setExistingGalleryImages([]);
                                setGalleryFiles([]);
                                setGalleryPreviewUrls([]);
                              }}
                              className="text-[11px] font-bold text-red-500 hover:text-red-700 transition-colors cursor-pointer px-1"
                            >
                              Clear All
                            </button>
                          )}
                          {existingGalleryImages.length + galleryFiles.length < 4 ? (
                            <label
                              htmlFor="gallery-image-input"
                              className="px-3 py-1 rounded-xl bg-[#F6F1FF] hover:bg-[#EFE9FF] text-[#7B5CFF] text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
                            >
                              <IconPlus className="w-3.5 h-3.5" />
                              <span>Add Photos ({4 - (existingGalleryImages.length + galleryFiles.length)} left)</span>
                            </label>
                          ) : (
                            <span className="px-3 py-1 rounded-xl bg-gray-100 text-gray-500 text-[11px] font-bold cursor-not-allowed">
                              Max 4 Reached
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border border-[#EAE3F7] rounded-2xl p-4 bg-[#FAF8FD] min-h-[160px] flex flex-col justify-center">
                        {galleryPreviewUrls.length === 0 && existingGalleryImages.length === 0 ? (
                          <label
                            htmlFor="gallery-image-input"
                            className="flex flex-col items-center justify-center cursor-pointer py-6 text-center"
                          >
                            <div className="w-10 h-10 rounded-xl bg-white border border-[#EAE3F7] flex items-center justify-center text-[#736E9B] mb-2 shadow-xs">
                              <IconPlus className="w-5 h-5" />
                            </div>
                            <span className="font-bold text-xs text-[#171136]">
                              Add up to 4 gallery photos from your computer
                            </span>
                            <span className="text-[11px] text-[#736E9B] mt-0.5">
                              Select multiple images to showcase all sides and details
                            </span>
                          </label>
                        ) : (
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                            {/* Existing Saved Gallery Images */}
                            {existingGalleryImages.map((g: any, i: number) => {
                              const rawImg = g.imageUrl || g.image_url || "/images/figure-samurai-red.svg";
                              const imgSrc = getMediaUrl(rawImg);
                              return (
                                <div
                                  key={`exist-${g.id || i}`}
                                  className="relative rounded-xl bg-white p-1.5 border border-[#EAE3F7] hover:border-red-300 shadow-xs flex flex-col items-center justify-center group h-24 overflow-hidden transition-all"
                                >
                                  <Image
                                    src={imgSrc}
                                    alt={`Gallery ${i}`}
                                    width={64}
                                    height={64}
                                    className="object-contain max-h-16"
                                    unoptimized
                                  />
                                  <span className="text-[9px] font-bold text-[#8A84A6] mt-1 truncate">Saved</span>
                                  <button
                                    type="button"
                                    onClick={() => removeExistingGalleryImage(g, i)}
                                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500 hover:bg-red-600 text-white text-[11px] font-bold flex items-center justify-center shadow-md hover:scale-110 transition-transform cursor-pointer"
                                    title="Delete this image from gallery"
                                  >
                                    ✕
                                  </button>
                                </div>
                              );
                            })}

                            {/* Newly Selected Local Gallery Files */}
                            {galleryPreviewUrls.map((url, idx) => (
                              <div
                                key={`new-${idx}`}
                                className="relative rounded-xl bg-white p-1.5 border border-[#7B5CFF]/50 shadow-xs flex flex-col items-center justify-center group h-24 overflow-hidden transition-all"
                              >
                                <Image
                                  src={url}
                                  alt={`New upload ${idx}`}
                                  width={64}
                                  height={64}
                                  className="object-contain max-h-16"
                                  unoptimized
                                />
                                <span className="text-[9px] font-bold text-[#7B5CFF] mt-1 truncate">New</span>
                                <button
                                  type="button"
                                  onClick={() => removeGalleryFile(idx)}
                                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500 hover:bg-red-600 text-white text-[11px] font-bold flex items-center justify-center shadow-md hover:scale-110 transition-transform cursor-pointer"
                                  title="Remove image"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}

                            {/* Add More Button (Only if total < 4) */}
                            {existingGalleryImages.length + galleryFiles.length < 4 && (
                              <label
                                htmlFor="gallery-image-input"
                                className="rounded-xl border border-dashed border-[#7B5CFF] bg-[#F6F1FF]/50 hover:bg-[#F6F1FF] flex flex-col items-center justify-center h-24 cursor-pointer text-[#7B5CFF] transition-colors"
                              >
                                <IconPlus className="w-5 h-5" />
                                <span className="text-[10px] font-bold mt-1">
                                  Add More ({4 - (existingGalleryImages.length + galleryFiles.length)} left)
                                </span>
                              </label>
                            )}
                          </div>
                        )}
                        <input
                          id="gallery-image-input"
                          type="file"
                          multiple
                          accept="image/*,.svg,image/svg+xml"
                          onChange={handleGalleryFilesChange}
                          disabled={existingGalleryImages.length + galleryFiles.length >= 4}
                          className="hidden"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Action Buttons Bar */}
                <div className="flex items-center justify-between pt-4 pb-12 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setActiveNav("products-all");
                    }}
                    className="px-6 py-3 rounded-2xl bg-white border border-[#EAE3F7] text-[#5C5478] hover:text-[#171136] font-bold text-xs hover:bg-[#F8F6FD] transition-all cursor-pointer flex items-center gap-2"
                  >
                    <IconArrowLeft className="w-4 h-4" />
                    <span>Cancel & Back</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={submittingProduct}
                      className="px-8 py-3 rounded-2xl bg-gradient-to-r from-[#FF4D6D] to-[#FF85A1] text-white font-extrabold text-xs shadow-[0_4px_16px_rgba(255,77,109,0.35)] hover:brightness-105 active:scale-95 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                    >
                      <IconCheck className="w-4 h-4" />
                      <span>{submittingProduct ? "Saving..." : (editingProduct ? "Save Changes" : "Create Product Listing")}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}



          {/* ========================================================= */}
          {/* 3) VIEW: PRODUCTS -> CATEGORIES */}
          {/* ========================================================= */}
          {activeNav === "products-taxonomy" && (
            <CategoriesManager onChanged={fetchData} />
          )}

          {/* ========================================================= */}
          {/* 3b) VIEW: APPEARANCE -> HOMEPAGE MEGA MENU */}
          {/* ========================================================= */}
          {activeNav === "appearance-mega-menu" && (
            <div className="space-y-6">
              <div>
                <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
                  Manage Mega Menu
                </h1>
                <p className="text-xs sm:text-sm text-[#736E9B]">
                  Choose which top-level categories appear in the hero mega menu and set their display order.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* In Mega Menu */}
                <div className="bg-white rounded-3xl border border-[#EAE3F7] shadow-xs p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-2 h-2 rounded-full bg-[#2ECC8F]" />
                    <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                      In Mega Menu ({megaMenuSelection.length})
                    </h2>
                  </div>

                  {megaMenuSelection.length === 0 ? (
                    <p className="text-xs text-[#8A84A6] py-6 text-center">
                      No categories selected yet. Add categories from the right.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {megaMenuSelection.map((id, index) => {
                        const cat = categories.find((c) => c.id === id);
                        if (!cat) return null;
                        return (
                          <div
                            key={id}
                            draggable
                            onDragStart={() => setMegaMenuDragIndex(index)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (megaMenuDragIndex !== null) {
                                reorderMegaMenuDrag(megaMenuDragIndex, index);
                              }
                              setMegaMenuDragIndex(null);
                            }}
                            onDragEnd={() => setMegaMenuDragIndex(null)}
                            className={`flex items-center gap-3 rounded-2xl border border-[#EAE3F7] px-3 py-2.5 bg-[#FAF8FE] transition-opacity cursor-grab active:cursor-grabbing ${
                              megaMenuDragIndex === index ? "opacity-40" : "opacity-100"
                            }`}
                          >
                            <IconGripVertical className="w-4 h-4 text-[#C7C0E8] shrink-0" />
                            <span className="w-6 h-6 rounded-full bg-[#171136] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                              {index + 1}
                            </span>
                            <span
                              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${cat.color || "#FF4D6D"}20` }}
                            >
                              <CategoryGlyph id={cat.id} color={cat.color || "#FF4D6D"} icon={cat.category_icon || cat.categoryIcon || cat.icon_type} />
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-bold text-[#171136] truncate">{cat.label}</p>
                              <p className="text-[10.5px] text-[#8A84A6]">
                                {cat.subcategories?.length || 0} subcategories
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => moveMegaMenuItem(index, -1)}
                                disabled={index === 0}
                                title="Move up"
                                className="w-7 h-7 rounded-lg bg-white border border-[#EAE3F7] hover:bg-[#F6F1FF] disabled:opacity-30 disabled:cursor-not-allowed text-[#7B5CFF] flex items-center justify-center cursor-pointer"
                              >
                                <IconChevronRight className="w-3.5 h-3.5 -rotate-90" />
                              </button>
                              <button
                                onClick={() => moveMegaMenuItem(index, 1)}
                                disabled={index === megaMenuSelection.length - 1}
                                title="Move down"
                                className="w-7 h-7 rounded-lg bg-white border border-[#EAE3F7] hover:bg-[#F6F1FF] disabled:opacity-30 disabled:cursor-not-allowed text-[#7B5CFF] flex items-center justify-center cursor-pointer"
                              >
                                <IconChevronRight className="w-3.5 h-3.5 rotate-90" />
                              </button>
                              <button
                                onClick={() => removeFromMegaMenu(id)}
                                title="Remove from mega menu"
                                className="w-7 h-7 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center cursor-pointer"
                              >
                                <IconClose className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Available Categories */}
                <div className="bg-white rounded-3xl border border-[#EAE3F7] shadow-xs p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <span className="w-2 h-2 rounded-full bg-[#8A84A6]" />
                    <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                      Available Categories ({megaMenuAvailable.length})
                    </h2>
                  </div>

                  {megaMenuAvailable.length === 0 ? (
                    <p className="text-xs text-[#8A84A6] py-6 text-center">
                      Every category is already in the mega menu.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {megaMenuAvailable.map((cat) => (
                        <div
                          key={cat.id}
                          className="flex items-center gap-3 rounded-2xl border border-[#EAE3F7] px-3 py-2.5"
                        >
                          <span
                            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${cat.color || "#FF4D6D"}20` }}
                          >
                            <CategoryGlyph id={cat.id} color={cat.color || "#FF4D6D"} icon={cat.category_icon || cat.categoryIcon || cat.icon_type} />
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-bold text-[#171136] truncate">{cat.label}</p>
                            <p className="text-[10.5px] text-[#8A84A6]">
                              {cat.subcategories?.length || 0} subcategories
                            </p>
                          </div>
                          <button
                            onClick={() => addToMegaMenu(cat.id)}
                            className="shrink-0 bg-[#FF4D6D] hover:bg-[#ff3358] text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <IconPlus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={saveMegaMenu}
                  disabled={savingMegaMenu}
                  className="bg-[#171136] hover:bg-[#251c4a] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold px-6 py-3 rounded-2xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  {savingMegaMenu ? (
                    <>
                      <IconRefresh className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <IconCheck className="w-4 h-4" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 3c) VIEW: APPEARANCE -> HERO SLIDES */}
          {/* ========================================================= */}
          {activeNav === "appearance-hero-slides" && <HeroSlidesManager />}

          {/* ========================================================= */}
          {/* 3c-2) VIEW: APPEARANCE -> HOMEPAGE CATEGORY SECTIONS */}
          {/* ========================================================= */}
          {activeNav === "appearance-homepage-sections" && <HomepageSectionsManager />}

          {/* ========================================================= */}
          {/* 3c-3) VIEW: APPEARANCE -> PROMO BANNERS */}
          {/* ========================================================= */}
          {activeNav === "appearance-promo-banners" && <PromoBannersManager />}

          {/* ========================================================= */}
          {/* 3d) VIEW: BLOG -> ALL POSTS */}
          {/* ========================================================= */}
          {activeNav === "blog-all" && (
            <BlogPostsList
              onCreate={() => {
                setEditingBlogPostId(undefined);
                navigateTo("blog-form");
              }}
              onEdit={(id) => {
                setEditingBlogPostId(id);
                navigateTo("blog-form", `/admin/blog/edit/${id}`);
              }}
            />
          )}

          {/* ========================================================= */}
          {/* 3e) VIEW: BLOG -> POST FORM */}
          {/* ========================================================= */}
          {activeNav === "blog-form" && (
            <BlogPostEditor postId={editingBlogPostId} onDone={() => navigateTo("blog-all")} />
          )}

          {/* ========================================================= */}
          {/* 3f) VIEW: BLOG -> TAXONOMY */}
          {/* ========================================================= */}
          {activeNav === "blog-taxonomy" && <BlogTaxonomyManager />}

          {/* ========================================================= */}
          {/* 4) VIEW: ORDERS -> ALL ORDERS */}
          {/* ========================================================= */}
          {activeNav === "orders-all" && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
                    All Orders
                  </h1>
                  <p className="text-xs sm:text-sm text-[#736E9B]">
                    View real-time customer orders, update tracking status, and generate invoices
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => navigateTo("orders-custom", "/admin/custom-order")}
                    className="px-4 py-2.5 bg-[#FF4D6D] hover:bg-[#ff3358] text-white font-bold text-xs sm:text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                  >
                    <IconPlus className="w-4 h-4" />
                    <span>Add New Order</span>
                  </button>
                </div>
              </div>

              {/* KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {loading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-white rounded-[18px] border border-[#EAE3F7] p-4 flex items-center gap-3.5 shadow-2xs animate-pulse"
                    >
                      <div className="w-11 h-11 rounded-[13px] bg-[#F4F0FA] shrink-0" />
                      <div className="space-y-2 flex-1">
                        <div className="h-3 w-16 bg-[#F0EBF8] rounded-md" />
                        <div className="h-6 w-12 bg-[#F0EBF8] rounded-md" />
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    {/* Total Orders Card */}
                    <div className="bg-white rounded-[18px] border border-[#EAE3F7] p-4 flex items-center gap-3.5 shadow-2xs">
                      <div className="w-11 h-11 rounded-[13px] bg-[#FFF1F4] flex items-center justify-center shrink-0">
                        <IconBag className="w-5 h-5 text-[#FF4D6D]" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#736E9B]">Total Orders</p>
                        <p className="font-[family-name:var(--font-display)] font-extrabold text-2xl text-[#171136]">
                          {orders.length}
                        </p>
                      </div>
                    </div>

                    {/* Processing Card */}
                    <div className="bg-white rounded-[18px] border border-[#EAE3F7] p-4 flex items-center gap-3.5 shadow-2xs">
                      <div className="w-11 h-11 rounded-[13px] bg-[#FFF4D6] flex items-center justify-center shrink-0">
                        <IconRefresh className="w-5 h-5 text-[#C08A00]" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#736E9B]">Processing</p>
                        <p className="font-[family-name:var(--font-display)] font-extrabold text-2xl text-[#171136]">
                          {orders.filter((o) => o.status === "processing").length}
                        </p>
                      </div>
                    </div>

                    {/* Shipped Card */}
                    <div className="bg-white rounded-[18px] border border-[#EAE3F7] p-4 flex items-center gap-3.5 shadow-2xs">
                      <div className="w-11 h-11 rounded-[13px] bg-[#E3F0FF] flex items-center justify-center shrink-0">
                        <IconTruck className="w-5 h-5 text-[#3B82F6]" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#736E9B]">Shipped</p>
                        <p className="font-[family-name:var(--font-display)] font-extrabold text-2xl text-[#171136]">
                          {orders.filter((o) => o.status === "shipped").length}
                        </p>
                      </div>
                    </div>

                    {/* Delivered Card */}
                    <div className="bg-white rounded-[18px] border border-[#EAE3F7] p-4 flex items-center gap-3.5 shadow-2xs">
                      <div className="w-11 h-11 rounded-[13px] bg-[#E7F8F0] flex items-center justify-center shrink-0">
                        <IconCheck className="w-5 h-5 text-[#2ECC8F]" />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#736E9B]">Delivered</p>
                        <p className="font-[family-name:var(--font-display)] font-extrabold text-2xl text-[#171136]">
                          {orders.filter((o) => o.status === "delivered").length}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Status Filter Tabs */}
              <div className="flex border-b border-[#EAE3F7] gap-2 overflow-x-auto whitespace-nowrap">
                {[
                  { id: "all", label: `All Orders (${loading ? "..." : orders.length})` },
                  { id: "pending", label: `Pending (${loading ? "..." : orders.filter(o => o.status === "pending").length})` },
                  { id: "processing", label: `Processing (${loading ? "..." : orders.filter(o => o.status === "processing").length})` },
                  { id: "shipped", label: `Shipped (${loading ? "..." : orders.filter(o => o.status === "shipped").length})` },
                  { id: "delivered", label: `Delivered (${loading ? "..." : orders.filter(o => o.status === "delivered").length})` },
                  { id: "cancelled", label: `Cancelled (${loading ? "..." : orders.filter(o => o.status === "cancelled").length})` },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setOrderStatusFilter(st.id)}
                    className={`pb-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all capitalize cursor-pointer ${
                      orderStatusFilter === st.id
                        ? "border-[#FF4D6D] text-[#FF4D6D]"
                        : "border-transparent text-[#736E9B] hover:text-[#171136]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Orders Data Table */}
              <div className="bg-white rounded-[22px] border border-[#EAE3F7] shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EAE3F7] text-[#8A84A6] bg-[#FDFBFF]">
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px]">ORDER</th>
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px]">CUSTOMER</th>
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px]">ITEMS</th>
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px]">DATE</th>
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px]">STATUS</th>
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px]">TOTAL</th>
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px]">NET INCOME</th>
                        <th className="py-4 px-5 font-bold tracking-wider text-[10.5px] text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EBF8]">
                      {loading ? (
                        Array.from({ length: 6 }).map((_, i) => (
                          <tr key={i} className="animate-pulse">
                            {/* ORDER */}
                            <td className="py-4 px-5 whitespace-nowrap">
                              <div className="h-4 w-20 bg-[#F0EBF8] rounded-md mb-1.5" />
                              <div className="h-2.5 w-14 bg-[#F4F0FA] rounded-md" />
                            </td>

                            {/* CUSTOMER */}
                            <td className="py-4 px-5 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-[#F4F0FA] shrink-0" />
                                <div className="space-y-1.5">
                                  <div className="h-3.5 w-24 bg-[#F0EBF8] rounded-md" />
                                  <div className="h-2.5 w-32 bg-[#F4F0FA] rounded-md" />
                                </div>
                              </div>
                            </td>

                            {/* ITEMS */}
                            <td className="py-4 px-5 whitespace-nowrap">
                              <div className="h-4 w-12 bg-[#F0EBF8] rounded-md" />
                            </td>

                            {/* DATE */}
                            <td className="py-4 px-5 whitespace-nowrap">
                              <div className="h-3.5 w-20 bg-[#F0EBF8] rounded-md mb-1.5" />
                              <div className="h-2.5 w-12 bg-[#F4F0FA] rounded-md" />
                            </td>

                            {/* STATUS */}
                            <td className="py-4 px-5 whitespace-nowrap">
                              <div className="h-7 w-24 bg-[#F4F0FA] rounded-xl border border-[#EAE3F7]" />
                            </td>

                            {/* TOTAL */}
                            <td className="py-4 px-5 whitespace-nowrap">
                              <div className="h-4 w-16 bg-[#F0EBF8] rounded-md" />
                            </td>

                            {/* NET INCOME */}
                            <td className="py-4 px-5 whitespace-nowrap">
                              <div className="h-4 w-16 bg-[#F0EBF8] rounded-md" />
                            </td>

                            {/* ACTIONS */}
                            <td className="py-4 px-5 whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-2 justify-end">
                                <div className="h-7 w-14 bg-[#F4F0FA] rounded-xl" />
                                <div className="h-7 w-7 bg-[#F4F0FA] rounded-xl" />
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-sm text-[#736E9B]">
                            No orders found matching your filter.
                          </td>
                        </tr>
                      ) : (
                        paginatedOrders.map((o) => {
                          const initial = (o.customer_name?.[0] || o.customer_email?.[0] || "O").toUpperCase();
                          const dateInfo = formatOrderDate(o.created_at);
                          const relTime = formatOrderRelativeTime(o.created_at);

                          return (
                            <tr key={o.id} className="hover:bg-[#F8F6FD] transition-colors">
                              {/* ORDER */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <p className="font-[family-name:var(--font-display)] font-extrabold text-sm text-[#171136]">
                                  {o.order_number}
                                </p>
                                {relTime && (
                                  <p className="text-[10px] text-[#8A84A6] font-medium mt-0.5">{relTime}</p>
                                )}
                              </td>

                              {/* CUSTOMER */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <div className="flex items-center gap-3">
                                  <div
                                    className={`w-9 h-9 rounded-full ${getOrderAvatarBg(
                                      initial
                                    )} font-extrabold flex items-center justify-center text-xs shrink-0 shadow-2xs`}
                                  >
                                    {initial}
                                  </div>
                                  <div>
                                    <p className="font-bold text-[#171136] text-sm leading-snug">
                                      {o.customer_name || "Guest Customer"}
                                    </p>
                                    <p className="text-[11px] text-[#736E9B]">{o.customer_email}</p>
                                  </div>
                                </div>
                              </td>

                              {/* ITEMS */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <span className="font-semibold text-[#171136] text-xs">
                                  {o.items?.length || 1} {o.items?.length === 1 ? "item" : "items"}
                                </span>
                              </td>

                              {/* DATE */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <p className="font-medium text-[#171136] text-xs">{dateInfo.date}</p>
                                {dateInfo.time && (
                                  <p className="text-[10px] text-[#8A84A6] mt-0.5">{dateInfo.time}</p>
                                )}
                              </td>

                              {/* STATUS */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <div className="relative inline-flex items-center">
                                    <select
                                      value={o.status}
                                      onChange={(e) => handleUpdateStatus(o.id, e.target.value)}
                                      disabled={Boolean(updatingOrderIds[o.id] || updatingOrderIds[o.order_number])}
                                      className={`appearance-none pl-6 pr-6 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all border outline-none disabled:cursor-wait ${
                                        o.status === "delivered"
                                          ? "bg-[#E7F8F0] text-[#2ECC8F] border-[#2ECC8F]/30"
                                          : o.status === "shipped"
                                          ? "bg-[#E3F0FF] text-[#3B82F6] border-[#3B82F6]/30"
                                          : o.status === "cancelled"
                                          ? "bg-[#FFF1F4] text-[#FF4D6D] border-[#FF4D6D]/30"
                                          : "bg-[#FFF4D6] text-[#C08A00] border-[#C08A00]/30"
                                      }`}
                                    >
                                      <option value="pending" className="bg-white text-[#171136]">Pending</option>
                                      <option value="processing" className="bg-white text-[#171136]">Processing</option>
                                      <option value="shipped" className="bg-white text-[#171136]">Shipped</option>
                                      <option value="delivered" className="bg-white text-[#171136]">Delivered</option>
                                      <option value="cancelled" className="bg-white text-[#171136]">Cancelled</option>
                                    </select>
                                    <span
                                      className={`absolute left-2.5 w-2 h-2 rounded-full pointer-events-none ${
                                        o.status === "delivered"
                                          ? "bg-[#2ECC8F]"
                                          : o.status === "shipped"
                                          ? "bg-[#3B82F6]"
                                          : o.status === "cancelled"
                                          ? "bg-[#FF4D6D]"
                                          : "bg-[#C08A00]"
                                      }`}
                                    />
                                    <span className="absolute right-2 pointer-events-none text-[8px] opacity-60">▼</span>
                                  </div>

                                  {Boolean(updatingOrderIds[o.id] || updatingOrderIds[o.order_number]) && (
                                    <div
                                      className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#FAF8FF] border border-[#EAE3F7] shadow-2xs animate-in fade-in"
                                      title="Syncing status with server..."
                                    >
                                      <div className="w-3.5 h-3.5 border-2 border-[#7B5CFF] border-t-transparent rounded-full animate-spin shrink-0" />
                                    </div>
                                  )}
                                </div>
                              </td>

                              {/* TOTAL */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <span
                                  className={`font-extrabold font-[family-name:var(--font-display)] text-sm text-[#171136] ${
                                    o.status === "cancelled" ? "opacity-40 line-through" : ""
                                  }`}
                                >
                                  ৳{Number(o.total_amount || 0).toLocaleString()}
                                </span>
                              </td>

                              {/* NET INCOME */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                {(() => {
                                  const { netIncome, totalTP } = getOrderNetIncome(o);
                                  if (o.status === "cancelled") {
                                    return (
                                      <span className="font-extrabold font-[family-name:var(--font-display)] text-xs text-[#8A84A6] line-through">
                                        ৳0
                                      </span>
                                    );
                                  }
                                  return (
                                    <div>
                                      <span
                                        className={`font-extrabold font-[family-name:var(--font-display)] text-sm ${
                                          netIncome >= 0 ? "text-[#059669]" : "text-[#E11D48]"
                                        }`}
                                      >
                                        {netIncome >= 0 ? "+" : ""}৳{netIncome.toLocaleString()}
                                      </span>
                                      {totalTP > 0 && (
                                        <p className="text-[10px] text-[#736E9B] mt-0.5 font-medium">
                                          TP: ৳{totalTP.toLocaleString()}
                                        </p>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>

                              {/* ACTIONS */}
                              <td className="py-4 px-5 whitespace-nowrap text-right">
                                <div className="inline-flex items-center gap-2 justify-end">
                                  <button
                                    onClick={() => {
                                      setSelectedOrder(o);
                                      setIsEditingOrder(false);
                                      navigateTo("orders-single", `/admin/orders/${o.id || o.order_number}`);
                                    }}
                                    className="px-3.5 py-1.5 bg-[#F6F1FF] hover:bg-[#EFE9FF] text-[#7B5CFF] font-bold text-xs rounded-xl border border-[#EAE3F7] transition-all cursor-pointer shadow-2xs"
                                  >
                                    View ↗
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedOrder(o);
                                      initOrderEditForm(o);
                                      setIsEditingOrder(true);
                                      navigateTo("orders-single", `/admin/orders/${o.id || o.order_number}`);
                                    }}
                                    className="px-3 py-1.5 bg-[#FFF4D6] hover:bg-[#FFEAB0] text-[#B76E00] font-bold text-xs rounded-xl border border-[#F3DF9D] transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
                                    title="Edit Order Details"
                                  >
                                    <IconEdit className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedOrder(o);
                                      setIsEditingOrder(false);
                                      navigateTo("orders-single", `/admin/orders/${o.id || o.order_number}`);
                                    }}
                                    className="p-1.5 bg-[#FFF1F4] hover:bg-[#FFE4EA] text-[#FF4D6D] rounded-xl transition-all cursor-pointer"
                                    title="Order Details"
                                  >
                                    <IconDots className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                {!loading && filteredOrders.length > 0 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-[#EAE3F7] bg-[#FDFBFF]">
                    <p className="text-xs text-[#736E9B]">
                      Showing <strong className="text-[#171136]">{(currentOrderPage - 1) * ORDERS_PER_PAGE + 1}</strong> - <strong className="text-[#171136]">{Math.min(currentOrderPage * ORDERS_PER_PAGE, filteredOrders.length)}</strong> of <strong className="text-[#171136]">{filteredOrders.length}</strong> orders
                    </p>

                    {totalOrderPages > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                          disabled={currentOrderPage <= 1}
                          className="px-3 py-1.5 rounded-xl border border-[#EAE3F7] text-xs font-bold text-[#736E9B] hover:text-[#171136] hover:bg-[#F6F1FF] disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                        >
                          ← Prev
                        </button>

                        {Array.from({ length: totalOrderPages }, (_, i) => i + 1).map((pg) => {
                          if (
                            pg === 1 ||
                            pg === totalOrderPages ||
                            (pg >= currentOrderPage - 1 && pg <= currentOrderPage + 1)
                          ) {
                            return (
                              <button
                                key={pg}
                                onClick={() => setOrderPage(pg)}
                                className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                  currentOrderPage === pg
                                    ? "bg-[#FF4D6D] text-white shadow-xs"
                                    : "border border-[#EAE3F7] text-[#736E9B] hover:text-[#171136] hover:bg-[#F6F1FF]"
                                }`}
                              >
                                {pg}
                              </button>
                            );
                          }
                          if (pg === currentOrderPage - 2 || pg === currentOrderPage + 2) {
                            return (
                              <span key={pg} className="px-1 text-xs text-[#8A84A6]">
                                ...
                              </span>
                            );
                          }
                          return null;
                        })}

                        <button
                          onClick={() => setOrderPage((p) => Math.min(totalOrderPages, p + 1))}
                          disabled={currentOrderPage >= totalOrderPages}
                          className="px-3 py-1.5 rounded-xl border border-[#EAE3F7] text-xs font-bold text-[#736E9B] hover:text-[#171136] hover:bg-[#F6F1FF] disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 4.5) VIEW: ORDERS -> SINGLE ORDER DETAILS (SOLID PAGE) */}
          {/* ========================================================= */}
          {activeNav === "orders-single" && (() => {
            const currentOrder =
              selectedOrder ||
              (initialOrderId ? orders.find((o) => String(o.id) === String(initialOrderId) || String(o.order_number) === String(initialOrderId)) : null) ||
              orders[0];

            if (!currentOrder) {
              return (
                <div className="bg-white rounded-3xl border border-[#EAE3F7] p-12 text-center shadow-xs space-y-4">
                  <p className="font-extrabold text-lg text-[#171136]">Order not found or loading...</p>
                  <button
                    onClick={() => navigateTo("orders-all", "/admin/orders")}
                    className="px-5 py-2.5 bg-[#FF4D6D] text-white font-bold text-xs rounded-xl shadow-md cursor-pointer hover:bg-[#ff3358] transition-all"
                  >
                    ← Return to All Orders
                  </button>
                </div>
              );
            }

            const initial = (currentOrder.customer_name?.[0] || currentOrder.customer_email?.[0] || "O").toUpperCase();
            const dateInfo = formatOrderDate(currentOrder.created_at);
            const trackingNum = currentOrder.tracking_number || `KS-TRACK-${currentOrder.id ? String(currentOrder.id).slice(0, 5).toUpperCase() : "88219"}`;

            const items = currentOrder.items && currentOrder.items.length > 0 ? currentOrder.items : [
              {
                id: "fallback-1",
                product_name: "Custom Order Item",
                price: currentOrder.total_amount,
                quantity: 1,
              }
            ];

            const subtotal = items.reduce((acc: number, item: any) => acc + (Number(item.price || 0) * (item.quantity || 1)), 0);
            const orderTotal = Number(currentOrder.total_amount || subtotal);
            const deliveryFee = typeof currentOrder.shipping_cost === "number" || typeof currentOrder.shipping_fee === "number" || typeof currentOrder.delivery_charge === "number"
              ? Number(currentOrder.shipping_cost ?? currentOrder.shipping_fee ?? currentOrder.delivery_charge ?? 0)
              : Math.max(0, orderTotal - subtotal);

            const statusLevels: Record<string, number> = {
              pending: 1,
              processing: 2,
              shipped: 3,
              delivered: 4,
              cancelled: 0,
            };
            const currentLevel = statusLevels[currentOrder.status] ?? 1;

            return (
              <div className="space-y-6 animate-in fade-in-50 duration-300">
                {/* Breadcrumb & Navigation */}
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        setIsEditingOrder(false);
                        navigateTo("orders-all", "/admin/orders");
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-[#F6F1FF] text-[#7B5CFF] font-bold text-xs rounded-xl border border-[#EAE3F7] transition-all cursor-pointer shadow-2xs"
                    >
                      ← Back to Orders
                    </button>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        onClick={() => {
                          setIsEditingOrder(false);
                          navigateTo("orders-all", "/admin/orders");
                        }}
                        className="text-[#736E9B] hover:text-[#171136] font-medium cursor-pointer"
                      >
                        Orders
                      </button>
                      <span className="text-[#8A84A6]">/</span>
                      <span className="font-extrabold text-[#171136]">#{currentOrder.order_number}</span>
                    </div>
                  </div>

                  {isEditingOrder && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF4D6] border border-[#F3DF9D] text-[#B76E00] font-bold text-xs shadow-2xs">
                      <span className="w-2 h-2 rounded-full bg-[#B76E00] animate-pulse" />
                      <span>Editing Order #{currentOrder.order_number}</span>
                    </span>
                  )}
                </div>

                {/* Order Header Card */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs">
                  <div>
                    <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
                      Order #{currentOrder.order_number}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#736E9B] font-medium mt-1">
                      Placed on {dateInfo.date} {dateInfo.time ? `at ${dateInfo.time}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                    {/* Status Badge */}
                    <div
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs capitalize ${
                        currentOrder.status === "delivered"
                          ? "bg-[#E7F8F0] text-[#2ECC8F]"
                          : currentOrder.status === "shipped"
                          ? "bg-[#E3F0FF] text-[#3B82F6]"
                          : currentOrder.status === "cancelled"
                          ? "bg-[#FFF1F4] text-[#FF4D6D]"
                          : "bg-[#FFF4D6] text-[#C08A00]"
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          currentOrder.status === "delivered"
                            ? "bg-[#2ECC8F]"
                            : currentOrder.status === "shipped"
                            ? "bg-[#3B82F6]"
                            : currentOrder.status === "cancelled"
                            ? "bg-[#FF4D6D]"
                            : "bg-[#C08A00]"
                        }`}
                      />
                      {currentOrder.status}
                    </div>

                    {/* Print A4 Invoice Button */}
                    <button
                      onClick={() => printOrderInvoice(currentOrder)}
                      className="px-3.5 py-2 bg-[#F6F1FF] hover:bg-[#EFE9FF] text-[#7B5CFF] font-bold text-xs rounded-xl border border-[#EAE3F7] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      title="Generate & Print A4 PDF Invoice"
                    >
                      <IconDownload className="w-3.5 h-3.5" />
                      <span>Print Invoice</span>
                    </button>

                    {/* Edit Order Toggle Button */}
                    <button
                      onClick={() => {
                        if (!isEditingOrder) {
                          initOrderEditForm(currentOrder);
                          setIsEditingOrder(true);
                        } else {
                          setIsEditingOrder(false);
                        }
                      }}
                      className={`px-3.5 py-2 font-bold text-xs rounded-xl border transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                        isEditingOrder
                          ? "bg-[#FFF1F4] border-[#FF4D6D]/30 text-[#FF4D6D] hover:bg-[#FFE4EA]"
                          : "bg-[#FFF4D6] border-[#F3DF9D] text-[#B76E00] hover:bg-[#FFEAB0]"
                      }`}
                      title={isEditingOrder ? "Discard changes and exit edit mode" : "Edit order details"}
                    >
                      <IconEdit className="w-3.5 h-3.5" />
                      <span>{isEditingOrder ? "Cancel Edit" : "Edit Order"}</span>
                    </button>

                    {/* Save Order Changes Button (when editing) */}
                    {isEditingOrder && (
                      <button
                        onClick={() => handleSaveOrderChanges(currentOrder)}
                        disabled={savingOrder}
                        className="px-4 py-2 bg-[#2ECC8F] hover:bg-[#28B880] text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-75"
                        title="Save all changes to server"
                      >
                        {savingOrder ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <IconCheck className="w-3.5 h-3.5" />
                            <span>Save Changes</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Quick Update Status Dropdown */}
                    {!isEditingOrder && (
                      <div className="relative inline-flex items-center gap-2">
                        <select
                          value={currentOrder.status}
                          onChange={(e) => {
                            const newSt = e.target.value;
                            handleUpdateStatus(currentOrder.id, newSt);
                          }}
                          disabled={Boolean(updatingOrderIds[currentOrder.id] || updatingOrderIds[currentOrder.order_number])}
                          className="px-4 py-2 bg-[#FF4D6D] hover:bg-[#ff3358] text-white font-bold text-xs rounded-xl transition-all cursor-pointer outline-none shadow-2xs disabled:opacity-85 disabled:cursor-wait"
                        >
                          <option value="pending" className="bg-white text-[#171136]">Status: Pending</option>
                          <option value="processing" className="bg-white text-[#171136]">Status: Processing</option>
                          <option value="shipped" className="bg-white text-[#171136]">Status: Shipped</option>
                          <option value="delivered" className="bg-white text-[#171136]">Status: Delivered</option>
                          <option value="cancelled" className="bg-white text-[#171136]">Status: Cancelled</option>
                        </select>

                        {Boolean(updatingOrderIds[currentOrder.id] || updatingOrderIds[currentOrder.order_number]) && (
                          <div
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#EAE3F7] shadow-xs text-xs font-bold text-[#FF4D6D] animate-in fade-in"
                            title="Syncing status with server..."
                          >
                            <div className="w-3.5 h-3.5 border-2 border-[#FF4D6D] border-t-transparent rounded-full animate-spin shrink-0" />
                            <span className="text-[11px]">Saving...</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Two Column Layout matching SVG */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* LEFT COLUMN: Order Info Cards */}
                  <div className="lg:col-span-5 space-y-6">
                    {/* Customer Information Card */}
                    <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                          Customer Information
                        </h2>
                        {isEditingOrder && (
                          <span className="text-[10px] font-bold text-[#B76E00] bg-[#FFF4D6] px-2.5 py-0.5 rounded-full border border-[#F3DF9D]">
                            Editable
                          </span>
                        )}
                      </div>

                      {isEditingOrder ? (
                        <div className="border-t border-[#F0EBF8] pt-4 space-y-3.5 text-xs">
                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Customer Name *
                            </label>
                            <input
                              type="text"
                              value={editOrderForm.customer_name}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, customer_name: e.target.value }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-semibold text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs"
                              placeholder="Customer Full Name"
                            />
                          </div>

                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Phone Number *
                            </label>
                            <input
                              type="text"
                              value={editOrderForm.customer_phone}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, customer_phone: e.target.value }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-semibold text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs font-mono"
                              placeholder="01XXXXXXXXX"
                            />
                          </div>

                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Email Address
                            </label>
                            <input
                              type="email"
                              value={editOrderForm.customer_email}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, customer_email: e.target.value }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-semibold text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs"
                              placeholder="customer@example.com"
                            />
                          </div>

                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Shipping Address *
                            </label>
                            <textarea
                              rows={3}
                              value={editOrderForm.shipping_address}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, shipping_address: e.target.value }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-medium text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs leading-relaxed resize-none"
                              placeholder="Full delivery address with city/district"
                            />
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="border-t border-[#F0EBF8] pt-4 flex items-center gap-3.5">
                            <div
                              className={`w-11 h-11 rounded-full ${getOrderAvatarBg(
                                initial
                              )} font-extrabold flex items-center justify-center text-sm shrink-0 shadow-2xs`}
                            >
                              {initial}
                            </div>
                            <div>
                              <p className="font-bold text-sm text-[#171136] leading-tight">
                                {currentOrder.customer_name || "Guest Customer"}
                              </p>
                              <p className="text-xs text-[#736E9B] mt-0.5">{currentOrder.customer_email || "No email provided"}</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                            <div>
                              <span className="text-[10px] font-bold text-[#8A84A6] uppercase tracking-wider block">
                                PHONE
                              </span>
                              <p className="font-semibold text-[#171136] mt-1 font-mono">
                                {currentOrder.customer_phone || "—"}
                              </p>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-[#8A84A6] uppercase tracking-wider block">
                                SHIPPING ADDRESS
                              </span>
                              <p className="font-medium text-[#171136] mt-1 leading-relaxed">
                                {currentOrder.shipping_address || "Standard Customer Address"}
                              </p>
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Status & Tracking Card */}
                    <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                          Status & Tracking
                        </h2>
                        {isEditingOrder && (
                          <span className="text-[10px] font-bold text-[#B76E00] bg-[#FFF4D6] px-2.5 py-0.5 rounded-full border border-[#F3DF9D]">
                            Editable
                          </span>
                        )}
                      </div>

                      {isEditingOrder ? (
                        <div className="border-t border-[#F0EBF8] pt-4 space-y-3.5 text-xs">
                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Order Status
                            </label>
                            <select
                              value={editOrderForm.status}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, status: e.target.value }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-bold text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs capitalize"
                            >
                              <option value="pending">Pending</option>
                              <option value="processing">Processing</option>
                              <option value="shipped">Shipped</option>
                              <option value="delivered">Delivered</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Tracking Number
                            </label>
                            <input
                              type="text"
                              value={editOrderForm.tracking_number}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, tracking_number: e.target.value }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-bold text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs font-mono"
                              placeholder="e.g. KS-TRACK-12345"
                            />
                          </div>

                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Shipping Carrier
                            </label>
                            <input
                              type="text"
                              value={editOrderForm.carrier}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, carrier: e.target.value }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-semibold text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs"
                              placeholder="e.g. Steadfast Courier"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="border-t border-[#F0EBF8] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center text-xs">
                          <div>
                            <span className="text-[10px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              ORDER STATUS
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold capitalize ${
                                currentOrder.status === "delivered"
                                  ? "bg-[#E7F8F0] text-[#2ECC8F]"
                                  : currentOrder.status === "shipped"
                                  ? "bg-[#E3F0FF] text-[#3B82F6]"
                                  : currentOrder.status === "cancelled"
                                  ? "bg-[#FFF1F4] text-[#FF4D6D]"
                                  : "bg-[#FFF4D6] text-[#C08A00]"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  currentOrder.status === "delivered"
                                    ? "bg-[#2ECC8F]"
                                    : currentOrder.status === "shipped"
                                    ? "bg-[#3B82F6]"
                                    : currentOrder.status === "cancelled"
                                    ? "bg-[#FF4D6D]"
                                    : "bg-[#C08A00]"
                                }`}
                              />
                              {currentOrder.status}
                            </span>
                          </div>

                          <div>
                            <span className="text-[10px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              TRACKING NUMBER
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-[#171136] font-mono">
                                {trackingNum}
                              </span>
                              <button
                                onClick={() => copyTracking(trackingNum)}
                                className="px-2.5 py-1 bg-[#F6F1FF] hover:bg-[#EFE9FF] text-[#7B5CFF] font-bold text-[11px] rounded-lg transition-all cursor-pointer"
                                title="Copy Tracking Number"
                              >
                                {copiedTracking ? "Copied! ✓" : "Copy ↗"}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Payment Information Card */}
                    <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                          Payment Information
                        </h2>
                        {isEditingOrder && (
                          <span className="text-[10px] font-bold text-[#B76E00] bg-[#FFF4D6] px-2.5 py-0.5 rounded-full border border-[#F3DF9D]">
                            Editable
                          </span>
                        )}
                      </div>

                      {isEditingOrder ? (
                        <div className="border-t border-[#F0EBF8] pt-4 space-y-3.5 text-xs">
                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Delivery Charge (৳)
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={editOrderForm.shipping_cost}
                              onChange={(e) => {
                                const newShip = Math.max(0, Number(e.target.value) || 0);
                                setEditOrderForm((prev: any) => {
                                  const itemsSub = (prev.items || []).reduce((acc: number, itm: any) => acc + ((Number(itm.price) || 0) * (Number(itm.quantity) || 1)), 0);
                                  return {
                                    ...prev,
                                    shipping_cost: newShip,
                                    total_amount: Math.round(itemsSub + newShip),
                                  };
                                });
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-bold text-xs text-[#171136] outline-none focus:border-[#7B5CFF] focus:bg-white transition-all shadow-2xs"
                              placeholder="60"
                            />
                          </div>

                          <div>
                            <label className="text-[10.5px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              Final Total Amount (৳)
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={editOrderForm.total_amount}
                              onChange={(e) => setEditOrderForm((prev: any) => ({ ...prev, total_amount: Math.max(0, Number(e.target.value) || 0) }))}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3F7] bg-[#FDFBFF] font-extrabold text-sm text-[#FF4D6D] outline-none focus:border-[#FF4D6D] focus:bg-white transition-all shadow-2xs"
                              placeholder="0"
                            />
                            <p className="text-[10.5px] text-[#736E9B] mt-1">
                              Auto-calculated from items + delivery, or set custom amount.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="border-t border-[#F0EBF8] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-[10px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              PAYMENT METHOD
                            </span>
                            <p className="font-semibold text-[#171136]">
                              Cash on Delivery / Card
                            </p>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-[#8A84A6] uppercase tracking-wider block mb-1">
                              PAYMENT STATUS
                            </span>
                            <span
                              className={`inline-block px-3 py-1 rounded-lg text-xs font-bold ${
                                currentOrder.status === "delivered"
                                  ? "bg-[#E7F8F0] text-[#2ECC8F]"
                                  : "bg-[#FFF4D6] text-[#C08A00]"
                              }`}
                            >
                              {currentOrder.status === "delivered" ? "Paid ✓" : "Pending COD"}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Order Items & Summary */}
                  <div className="lg:col-span-7 space-y-6">
                    {/* Order Items Card */}
                    <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                          Ordered Items
                        </h2>
                        <div className="flex items-center gap-2">
                          {isEditingOrder && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsAddProductPickerOpen(!isAddProductPickerOpen);
                                setOrderProductSearchQuery("");
                              }}
                              className="px-3.5 py-1.5 bg-[#F6F1FF] hover:bg-[#EFE9FF] text-[#7B5CFF] font-bold text-xs rounded-xl border border-[#EAE3F7] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                              title="Add product from catalog"
                            >
                              <IconPlus className="w-3.5 h-3.5" />
                              <span>{isAddProductPickerOpen ? "Close Catalog" : "+ Add Product"}</span>
                            </button>
                          )}
                          <span className="text-xs font-semibold text-[#736E9B] bg-[#F6F1FF] px-3 py-1 rounded-full border border-[#EAE3F7]">
                            {(isEditingOrder ? editOrderForm.items : items).length} {(isEditingOrder ? editOrderForm.items : items).length === 1 ? "item" : "items"}
                          </span>
                        </div>
                      </div>

                      {/* Searchable Catalog Picker to Add Product */}
                      {isEditingOrder && isAddProductPickerOpen && (
                        <div className="p-4 bg-[#FAF8FF] border border-[#7B5CFF]/30 rounded-2xl shadow-sm space-y-3 animate-in fade-in duration-200">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <IconBox className="w-4 h-4 text-[#7B5CFF]" />
                              <span className="font-extrabold text-xs text-[#171136]">Select Product from Catalog to Add</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsAddProductPickerOpen(false)}
                              className="text-[#8A84A6] hover:text-[#171136] text-xs p-1 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>

                          <div className="relative flex items-center">
                            <IconSearch className="absolute left-3 w-3.5 h-3.5 text-[#8A84A6] pointer-events-none" />
                            <input
                              type="text"
                              placeholder="Search product by name, SKU, or category..."
                              value={orderProductSearchQuery}
                              onChange={(e) => setOrderProductSearchQuery(e.target.value)}
                              className="w-full pl-9 pr-3 py-2 bg-white border border-[#EAE3F7] rounded-xl text-xs font-semibold text-[#171136] focus:outline-none focus:border-[#7B5CFF] shadow-2xs"
                              autoFocus
                            />
                          </div>

                          <div className="max-h-60 overflow-y-auto divide-y divide-[#F0EBF8] bg-white rounded-xl border border-[#EAE3F7]">
                            {orderEditFilteredProducts.length === 0 ? (
                              <div className="p-4 text-center text-xs text-[#8A84A6]">No products found matching &ldquo;{orderProductSearchQuery}&rdquo;</div>
                            ) : (
                              orderEditFilteredProducts.map((p) => {
                                const rawPrice = parseFloat(
                                  String(p.discountedPrice || p.price || "0").replace(/[^\d.]/g, "")
                                ) || 0;
                                return (
                                  <div
                                    key={p.id}
                                    onClick={() => handleAddProductToOrder(p)}
                                    className="p-2.5 flex items-center justify-between gap-3 hover:bg-[#F6F1FF] transition-colors cursor-pointer group"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                      <div className="w-9 h-9 rounded-lg bg-[#FAF8FF] border border-[#EAE3F7] overflow-hidden flex items-center justify-center shrink-0">
                                        {p.image || p.image_file ? (
                                          <img
                                            src={getMediaUrl(p.image || String(p.image_file))}
                                            alt={p.name}
                                            className="w-full h-full object-cover"
                                            onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                                          />
                                        ) : (
                                          <IconBox className="w-3.5 h-3.5 text-[#7B5CFF]" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <p className="font-bold text-xs text-[#171136] truncate group-hover:text-[#7B5CFF] transition-colors">
                                          {p.name}
                                        </p>
                                        <p className="text-[10px] text-[#736E9B]">
                                          SKU: {p.sku || "—"} • Stock: {p.stock ?? 0}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="font-extrabold text-xs text-[#FF4D6D]">৳{rawPrice.toLocaleString()}</span>
                                      <span className="block text-[10px] text-[#7B5CFF] font-bold group-hover:underline">+ Add</span>
                                    </div>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}

                      {isEditingOrder ? (
                        <div className="space-y-3.5 border-t border-[#F0EBF8] pt-3">
                          {editOrderForm.items.map((it: any, itIdx: number) => {
                            const itTotal = (Number(it.price) || 0) * (Number(it.quantity) || 1);
                            const matchedProd = products.find(
                              (p) => String(p.id) === String(it.productId || it.product_id || it.product) ||
                                     p.name.trim().toLowerCase() === String(it.product_name || "").trim().toLowerCase()
                            );
                            const catalogStock = typeof matchedProd?.stock === "number" ? Math.max(0, matchedProd.stock) : (typeof it.stock === "number" ? Math.max(0, it.stock) : 0);
                            const origQty = typeof it.originalQuantity === "number" ? it.originalQuantity : (it.id ? it.quantity : 0);
                            const maxAllowedQty = it.id ? (origQty + catalogStock) : catalogStock;

                            return (
                              <div key={itIdx} className="p-4 bg-[#FAF8FE] rounded-2xl border border-[#ECE6F6] space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-bold text-[#8A84A6] uppercase tracking-wider">
                                      Line Item #{itIdx + 1}
                                    </span>
                                    {it.lotNumber && (
                                      <span className="text-[10px] font-bold text-[#7B5CFF] bg-[#F6F1FF] px-2 py-0.5 rounded-md border border-[#EAE3F7]">
                                        Batch / Lot: {it.lotNumber}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setChangingItemIndex(changingItemIndex === itIdx ? null : itIdx);
                                        setOrderProductSearchQuery("");
                                      }}
                                      className="px-2.5 py-1 text-[#7B5CFF] hover:bg-[#F6F1FF] rounded-lg transition-all cursor-pointer flex items-center gap-1 text-[11px] font-bold border border-[#EAE3F7]"
                                      title="Change product object"
                                    >
                                      <IconRefresh className="w-3 h-3" />
                                      <span>{changingItemIndex === itIdx ? "Cancel Change" : "Change Product"}</span>
                                    </button>

                                    {editOrderForm.items.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditOrderForm((prev: any) => {
                                            const filtered = prev.items.filter((_: any, i: number) => i !== itIdx);
                                            const sub = filtered.reduce((acc: number, item: any) => acc + (Number(item.price || 0) * (Number(item.quantity) || 1)), 0);
                                            const ship = Number(prev.shipping_cost) || 0;
                                            return {
                                              ...prev,
                                              items: filtered,
                                              total_amount: Math.round(sub + ship),
                                            };
                                          });
                                        }}
                                        className="p-1.5 text-[#FF4D6D] hover:bg-[#FFF1F4] rounded-lg transition-all cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                                        title="Remove this line item"
                                      >
                                        <IconTrash className="w-3.5 h-3.5" />
                                        <span>Remove</span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Selected Product Card (Displays real Product Object) */}
                                <div className="p-3 bg-white rounded-xl border border-[#EAE3F7] flex items-center gap-3 shadow-2xs">
                                  <div className="w-12 h-12 rounded-xl bg-[#FAF8FF] border border-[#EAE3F7] overflow-hidden flex items-center justify-center shrink-0">
                                    {it.image ? (
                                      <img
                                        src={getMediaUrl(it.image)}
                                        alt={it.product_name}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          (e.target as HTMLElement).style.display = "none";
                                        }}
                                      />
                                    ) : (
                                      <IconBox className="w-5 h-5 text-[#7B5CFF]" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="font-extrabold text-xs text-[#171136] leading-tight" title={it.product_name}>
                                      {it.product_name || "Custom Item"}
                                    </p>
                                    <div className="flex items-center gap-2 mt-1 text-[11px] text-[#736E9B] flex-wrap">
                                      {it.sku && <span className="font-mono">SKU: {it.sku}</span>}
                                      {it.productId && <span className="text-[10px] text-[#8A84A6]">ID: #{String(it.productId).slice(0, 8)}</span>}
                                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${catalogStock > 0 ? "bg-[#E7F8F0] text-[#2ECC8F]" : "bg-[#FFF1F4] text-[#FF4D6D]"}`}>
                                        Store Stock: {catalogStock} remaining
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* Searchable Picker when Admin clicks "Change Product" */}
                                {changingItemIndex === itIdx && (
                                  <div className="p-3 bg-white border border-[#7B5CFF] rounded-xl shadow-lg space-y-2.5 animate-in fade-in duration-150">
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-xs text-[#171136]">Select Replacement Product:</span>
                                      <button
                                        type="button"
                                        onClick={() => setChangingItemIndex(null)}
                                        className="text-xs text-[#8A84A6] hover:text-[#171136]"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                    <div className="relative flex items-center">
                                      <IconSearch className="absolute left-3 w-3.5 h-3.5 text-[#8A84A6] pointer-events-none" />
                                      <input
                                        type="text"
                                        placeholder="Filter catalog products..."
                                        value={orderProductSearchQuery}
                                        onChange={(e) => setOrderProductSearchQuery(e.target.value)}
                                        className="w-full pl-9 pr-3 py-2 bg-[#FAF8FF] border border-[#EAE3F7] rounded-lg text-xs font-semibold text-[#171136] focus:outline-none focus:border-[#7B5CFF]"
                                        autoFocus
                                      />
                                    </div>
                                    <div className="max-h-48 overflow-y-auto divide-y divide-[#F0EBF8] border border-[#EAE3F7] rounded-lg">
                                      {orderEditFilteredProducts.length === 0 ? (
                                        <div className="p-3 text-center text-xs text-[#8A84A6]">No products found</div>
                                      ) : (
                                        orderEditFilteredProducts.map((p) => {
                                          const rawPrice = parseFloat(
                                            String(p.discountedPrice || p.price || "0").replace(/[^\d.]/g, "")
                                          ) || 0;
                                          const stockVal = p.stock ?? 0;
                                          const isOutOfStock = stockVal <= 0;

                                          return (
                                            <div
                                              key={p.id}
                                              onClick={() => {
                                                if (isOutOfStock) {
                                                  showToast(`⚠️ "${p.name}" is out of stock in the store. Please restock or add a new lot first.`);
                                                  return;
                                                }
                                                handleSelectProductForItem(p, itIdx);
                                              }}
                                              className={`p-2 flex items-center justify-between gap-2 cursor-pointer group text-xs transition-colors ${
                                                isOutOfStock ? "opacity-60 bg-[#FAF8FE] hover:bg-[#FFF1F4]" : "hover:bg-[#F6F1FF]"
                                              }`}
                                            >
                                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                                <div className="w-8 h-8 rounded-lg bg-[#FAF8FF] border border-[#EAE3F7] overflow-hidden flex items-center justify-center shrink-0">
                                                  {p.image || p.image_file ? (
                                                    <img
                                                      src={getMediaUrl(p.image || String(p.image_file))}
                                                      alt={p.name}
                                                      className="w-full h-full object-cover"
                                                      onError={(e) => { (e.target as HTMLElement).style.display = "none"; }}
                                                    />
                                                  ) : (
                                                    <IconBox className="w-3.5 h-3.5 text-[#7B5CFF]" />
                                                  )}
                                                </div>
                                                <div className="min-w-0 flex-1 truncate">
                                                  <p className="font-semibold text-[#171136] group-hover:text-[#7B5CFF] truncate">
                                                    {p.name}
                                                  </p>
                                                  <p className={`text-[10px] ${isOutOfStock ? "text-[#FF4D6D] font-bold" : "text-[#736E9B]"}`}>
                                                    Stock: {stockVal} {isOutOfStock ? "(Out of Stock)" : "available"}
                                                  </p>
                                                </div>
                                              </div>
                                              <div className="text-right shrink-0">
                                                <span className="font-extrabold text-[#FF4D6D]">৳{rawPrice.toLocaleString()}</span>
                                                <span className="block text-[10px] text-[#7B5CFF] font-bold">Select ↵</span>
                                              </div>
                                            </div>
                                          );
                                        })
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Quantity, Unit Price, Line Total Controls */}
                                <div className="grid grid-cols-1 sm:grid-cols-8 gap-3 items-center pt-1 text-xs">
                                  <div className="sm:col-span-3">
                                    <div className="flex items-center justify-between mb-1">
                                      <label className="text-[10.5px] font-bold text-[#736E9B]">Quantity</label>
                                      <span
                                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                                          catalogStock > 0 ? "text-[#7B5CFF] bg-[#F6F1FF]" : "text-[#FF4D6D] bg-[#FFF1F4]"
                                        }`}
                                        title={`Catalog stock: ${catalogStock}. Max allowed for this order: ${maxAllowedQty}`}
                                      >
                                        Max: {maxAllowedQty} ({catalogStock} in stock)
                                      </span>
                                    </div>
                                    <input
                                      type="number"
                                      min="1"
                                      max={Math.max(1, maxAllowedQty)}
                                      value={it.quantity}
                                      onChange={(e) => {
                                        let qty = Math.max(1, Number(e.target.value) || 1);
                                        if (maxAllowedQty > 0 && qty > maxAllowedQty) {
                                          qty = maxAllowedQty;
                                          showToast(`⚠️ Stock Limit: Max allowed for this order is ${maxAllowedQty} (${catalogStock} in store + ${origQty} in order). Restock or add a new lot to add more.`);
                                        }
                                        setEditOrderForm((prev: any) => {
                                          const updated = [...prev.items];
                                          updated[itIdx] = { ...updated[itIdx], quantity: qty };
                                          const sub = updated.reduce((acc: number, itm: any) => acc + (Number(itm.price || 0) * (Number(itm.quantity) || 1)), 0);
                                          const ship = Number(prev.shipping_cost) || 0;
                                          return { ...prev, items: updated, total_amount: Math.round(sub + ship) };
                                        });
                                      }}
                                      className={`w-full px-3 py-2 rounded-xl border bg-white font-bold text-xs text-center text-[#171136] outline-none shadow-2xs transition-colors ${
                                        it.quantity >= maxAllowedQty && maxAllowedQty > 0
                                          ? "border-[#FFB703] focus:border-[#FFB703]"
                                          : "border-[#EAE3F7] focus:border-[#7B5CFF]"
                                      }`}
                                    />
                                  </div>

                                  <div className="sm:col-span-3">
                                    <label className="text-[10.5px] font-bold text-[#736E9B] block mb-1">
                                      Unit Price (৳) {it.lotNumber && <span className="text-[9.5px] text-[#7B5CFF] font-normal">(Lot Price)</span>}
                                    </label>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={it.price}
                                      onChange={(e) => {
                                        const pr = Math.max(0, Number(e.target.value) || 0);
                                        setEditOrderForm((prev: any) => {
                                          const updated = [...prev.items];
                                          updated[itIdx] = { ...updated[itIdx], price: pr };
                                          const sub = updated.reduce((acc: number, itm: any) => acc + (Number(itm.price || 0) * (Number(itm.quantity) || 1)), 0);
                                          const ship = Number(prev.shipping_cost) || 0;
                                          return { ...prev, items: updated, total_amount: Math.round(sub + ship) };
                                        });
                                      }}
                                      className="w-full px-3 py-2 rounded-xl border border-[#EAE3F7] bg-white font-bold text-xs text-right text-[#171136] outline-none focus:border-[#7B5CFF] shadow-2xs"
                                    />
                                  </div>

                                  <div className="sm:col-span-2 text-right">
                                    <label className="text-[10.5px] font-bold text-[#736E9B] block mb-1">Line Total</label>
                                    <span className="font-extrabold text-xs text-[#171136] block py-2">
                                      ৳{itTotal.toLocaleString()}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                          {/* Real-time Order Summary for Edit Mode */}
                          {(() => {
                            const editSubtotal = (editOrderForm.items || []).reduce((acc: number, it: any) => acc + ((Number(it.price) || 0) * (Number(it.quantity) || 1)), 0);
                            const editDelivery = Number(editOrderForm.shipping_cost) || 0;
                            const editTotal = Number(editOrderForm.total_amount) || (editSubtotal + editDelivery);

                            return (
                              <div className="border-t border-[#F0EBF8] pt-4 space-y-2 text-xs text-right">
                                <div className="flex justify-end gap-8 text-[#736E9B]">
                                  <span>Subtotal</span>
                                  <span className="font-semibold text-[#171136] w-24">৳{editSubtotal.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-end gap-8 text-[#736E9B]">
                                  <span>Delivery Fee</span>
                                  <span className="font-semibold text-[#171136] w-24">৳{editDelivery.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-end gap-8 text-base font-extrabold border-t border-[#F0EBF8] pt-2 text-[#171136]">
                                  <span>Total Amount</span>
                                  <span className="text-[#FF4D6D] w-24">৳{editTotal.toLocaleString()}</span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      ) : (
                        <>
                          <div className="overflow-x-auto border-t border-[#F0EBF8] pt-2">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-[#8A84A6] border-b border-[#F0EBF8]">
                                  <th className="py-3 font-bold text-[10.5px] tracking-wider uppercase">PRODUCT</th>
                                  <th className="py-3 font-bold text-[10.5px] tracking-wider uppercase text-center">QTY</th>
                                  <th className="py-3 font-bold text-[10.5px] tracking-wider uppercase text-right">PRICE</th>
                                  <th className="py-3 font-bold text-[10.5px] tracking-wider uppercase text-right">TOTAL</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F0EBF8]">
                                {items.map((item: any, idx: number) => {
                                  const itemInitial = (item.product_name?.[0] || "P").toUpperCase();
                                  const itemTotal = Number(item.price || 0) * (item.quantity || 1);
                                  const itemImage = item.image || item.product_image || item.product?.image;
                                  const itemSku = item.sku || item.product?.sku || "";
                                  const productTarget = item.slug || item.productId || item.product_id || item.product?.slug || item.product?.id;
                                  const productUrl = productTarget ? `/product/${productTarget}` : null;

                                  return (
                                    <tr key={idx} className="hover:bg-[#F8F6FD]/60 transition-colors">
                                      <td className="py-3.5 pr-2">
                                        <div className="flex items-center gap-3">
                                          {productUrl ? (
                                            <Link
                                              href={productUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="w-10 h-10 rounded-xl bg-[#F8F6FC] border border-[#ECE6F6] overflow-hidden flex items-center justify-center shrink-0 hover:ring-2 hover:ring-[#7B5CFF]/30 transition-all"
                                            >
                                              {itemImage && itemImage !== "/images/figure-samurai-red.svg" ? (
                                                <img
                                                  src={getMediaUrl(itemImage)}
                                                  alt={item.product_name || "Product"}
                                                  className="w-full h-full object-cover object-center"
                                                  onError={(e) => {
                                                    (e.currentTarget as HTMLImageElement).style.display = "none";
                                                  }}
                                                />
                                              ) : (
                                                <div className="w-full h-full bg-[#FFF1F4] text-[#FF4D6D] font-extrabold flex items-center justify-center text-xs">
                                                  {itemInitial}
                                                </div>
                                              )}
                                            </Link>
                                          ) : (
                                            <div className="w-10 h-10 rounded-xl bg-[#F8F6FC] border border-[#ECE6F6] overflow-hidden flex items-center justify-center shrink-0">
                                              {itemImage && itemImage !== "/images/figure-samurai-red.svg" ? (
                                                <img
                                                  src={getMediaUrl(itemImage)}
                                                  alt={item.product_name || "Product"}
                                                  className="w-full h-full object-cover object-center"
                                                  onError={(e) => {
                                                    (e.currentTarget as HTMLImageElement).style.display = "none";
                                                  }}
                                                />
                                              ) : (
                                                <div className="w-full h-full bg-[#FFF1F4] text-[#FF4D6D] font-extrabold flex items-center justify-center text-xs">
                                                  {itemInitial}
                                                </div>
                                              )}
                                            </div>
                                          )}
                                          <div>
                                            {productUrl ? (
                                              <Link
                                                href={productUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="font-bold text-[#171136] text-xs sm:text-sm leading-tight hover:text-[#7B5CFF] transition-colors inline-block"
                                              >
                                                {item.product_name}
                                              </Link>
                                            ) : (
                                              <p className="font-bold text-[#171136] text-xs sm:text-sm leading-tight">
                                                {item.product_name}
                                              </p>
                                            )}
                                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                              {itemSku ? (
                                                <p className="text-[10.5px] text-[#736E9B] font-mono">
                                                  SKU: {itemSku}
                                                </p>
                                              ) : null}
                                              {(item.lotNumber || item.lot_number) && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EEF2FF] text-[#4F46E5] text-[10px] font-bold font-mono border border-[#C7D2FE]">
                                                  <span className="text-[#6366F1] font-semibold">Lot:</span> {item.lotNumber || item.lot_number}
                                                </span>
                                              )}
                                            </div>
                                            {(item.isPreorder || item.is_preorder) && (
                                              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#FFF1D6] text-[#B76E00] text-[10px] font-extrabold uppercase tracking-wide">
                                                Pre-order · no stock deducted
                                              </span>
                                            )}
                                            {Array.isArray(item.bundleItems) && item.bundleItems.length > 0 && (
                                              <p className="text-[10.5px] text-[#7B5CFF] mt-0.5">
                                                Includes:{" "}
                                                {item.bundleItems.map((b: { name: string; quantity: number }) => `${b.quantity}× ${b.name}`).join(", ")}
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-2 text-center font-bold text-[#171136]">
                                        ×{item.quantity || 1}
                                      </td>
                                      <td className="py-3.5 px-2 text-right font-medium text-[#736E9B]">
                                        {(item.originalPrice || item.original_price || item.regularPrice || item.regular_price) &&
                                          Number(item.originalPrice || item.original_price || item.regularPrice || item.regular_price) > Number(item.price) && (
                                            <span className="line-through text-[11px] text-[#8A84A6] mr-1.5 block sm:inline">
                                              ৳{Number(item.originalPrice || item.original_price || item.regularPrice || item.regular_price).toLocaleString()}
                                            </span>
                                          )}
                                        <span className="text-[#171136] font-semibold">
                                          ৳{Number(item.price || 0).toLocaleString()}
                                        </span>
                                      </td>
                                      <td className="py-3.5 pl-2 text-right font-extrabold text-[#171136] text-sm">
                                        ৳{itemTotal.toLocaleString()}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {(() => {
                            const discountVal = typeof currentOrder.discount === "number" || typeof currentOrder.discount === "string"
                              ? Number(currentOrder.discount)
                              : Math.max(0, (subtotal + deliveryFee) - Number(currentOrder.total_amount || 0));

                            return (
                              <div className="border-t border-[#F0EBF8] pt-4 space-y-2 text-xs text-right">
                                <div className="flex justify-end gap-8 text-[#736E9B]">
                                  <span>Subtotal</span>
                                  <span className="font-semibold text-[#171136] w-24">৳{subtotal.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-end gap-8 text-[#736E9B]">
                                  <span>Standard Delivery</span>
                                  <span className={`font-semibold w-24 ${deliveryFee > 0 ? "text-[#171136]" : "text-emerald-600"}`}>
                                    {deliveryFee > 0 ? `৳${deliveryFee.toLocaleString()}` : "৳0"}
                                  </span>
                                </div>
                                {discountVal > 0 && (
                                  <div className="flex justify-end gap-8 text-emerald-600 font-bold">
                                    <span>Discount</span>
                                    <span className="w-24">-৳{discountVal.toLocaleString()}</span>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </>
                      )}
                    </div>

                    {/* Order Total Card */}
                    <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                      <div className="flex flex-wrap items-center gap-6 sm:gap-10">
                        <div>
                          <span className="text-[11px] font-bold text-[#8A84A6] uppercase tracking-wider block">
                            Order Total
                          </span>
                          <p className="font-[family-name:var(--font-display)] font-extrabold text-3xl sm:text-4xl text-[#FF4D6D] mt-1">
                            ৳{Number(isEditingOrder ? editOrderForm.total_amount : (currentOrder.total_amount || 0)).toLocaleString()}
                          </p>
                        </div>

                        {(() => {
                          let netIncome = 0;
                          let totalTP = 0;

                          if (isEditingOrder) {
                            const editItems = Array.isArray(editOrderForm.items) ? editOrderForm.items : [];
                            let totalSelling = 0;
                            let sumTP = 0;

                            for (const it of editItems) {
                              const sellPrice = Number(it.price || 0);
                              const qty = Math.max(1, Number(it.quantity || 1));

                              let rawTP = it.trade_price || it.tradePrice || "";
                              if (!rawTP) {
                                const pId = it.productId || it.product_id || it.product;
                                const matched = products.find(
                                  (p) => String(p.id) === String(pId) || p.name.trim().toLowerCase() === String(it.product_name || "").trim().toLowerCase()
                                );
                                if (matched) {
                                  rawTP = matched.tradePrice || (matched as any).trade_price || "";
                                }
                              }

                              const cleanTP = String(rawTP).replace(/[^0-9.]/g, "");
                              const unitTP = parseFloat(cleanTP) || 0;

                              totalSelling += sellPrice * qty;
                              sumTP += unitTP * qty;
                            }

                            const discount = Number(currentOrder.discount || currentOrder.discount_amount || 0);
                            netIncome = Math.round((totalSelling - sumTP - discount) * 100) / 100;
                            totalTP = Math.round(sumTP * 100) / 100;
                          } else {
                            const res = getOrderNetIncome(currentOrder);
                            netIncome = res.netIncome;
                            totalTP = res.totalTP;
                          }

                          const orderStatus = isEditingOrder ? editOrderForm.status : currentOrder.status;

                          return (
                            <div className="border-l border-[#F0EBF8] pl-6 sm:pl-8">
                              <span className="text-[11px] font-bold text-[#8A84A6] uppercase tracking-wider block">
                                Net Income (Profit)
                              </span>
                              <p
                                className={`font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl mt-1 ${
                                  orderStatus === "cancelled"
                                    ? "text-[#8A84A6] line-through"
                                    : netIncome >= 0
                                    ? "text-[#059669]"
                                    : "text-[#E11D48]"
                                }`}
                              >
                                {orderStatus === "cancelled" ? "৳0" : `${netIncome >= 0 ? "+" : ""}৳${netIncome.toLocaleString()}`}
                              </p>
                              {totalTP > 0 && orderStatus !== "cancelled" && (
                                <p className="text-[11px] text-[#736E9B] mt-0.5 font-medium">
                                  Total Cost (TP): ৳{totalTP.toLocaleString()}
                                </p>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex items-center gap-3">
                        {isEditingOrder ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setIsEditingOrder(false)}
                              className="px-5 py-3.5 bg-[#F6F1FF] hover:bg-[#EFE9FF] text-[#7B5CFF] font-bold text-xs rounded-xl border border-[#EAE3F7] transition-all cursor-pointer shadow-2xs"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveOrderChanges(currentOrder)}
                              disabled={savingOrder}
                              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#2ECC8F] hover:bg-[#28B880] text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-75"
                            >
                              {savingOrder ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  <span>Saving Changes...</span>
                                </>
                              ) : (
                                <>
                                  <IconCheck className="w-4 h-4" />
                                  <span>Save Order Changes</span>
                                </>
                              )}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => printOrderInvoice(currentOrder)}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#FF4D6D] hover:bg-[#ff3358] text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer"
                            title="Generate & Print A4 PDF Invoice"
                          >
                            <IconDownload className="w-4 h-4" />
                            <span>Print A4 Invoice (PDF) ↓</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom: Order Activity Timeline Card */}
                <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs space-y-5">
                  <h2 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[#171136]">
                    Order Activity Timeline
                  </h2>
                  <div className="border-t border-[#F0EBF8] pt-5 grid grid-cols-1 md:grid-cols-4 gap-5 text-xs">
                    {/* Step 1: Placed */}
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#FFF1F4] text-[#FF4D6D] flex items-center justify-center shrink-0 font-bold">
                        ✓
                      </div>
                      <div>
                        <p className="font-bold text-[#171136]">Order Placed</p>
                        <p className="text-[11px] text-[#736E9B] mt-0.5">
                          Order #{currentOrder.order_number} confirmed.
                        </p>
                      </div>
                    </div>

                    {/* Step 2: Processing */}
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold ${
                          currentLevel >= 2
                            ? "bg-[#FFF4D6] text-[#C08A00]"
                            : "bg-gray-100 text-gray-400"
                        }`}
                      >
                        {currentLevel >= 2 ? "✓" : "2"}
                      </div>
                      <div>
                        <p className={`font-bold ${currentLevel >= 2 ? "text-[#171136]" : "text-gray-400"}`}>
                          Processing
                        </p>
                        <p className="text-[11px] text-[#736E9B] mt-0.5">
                          Packed & verified for shipping.
                        </p>
                      </div>
                    </div>

                    {/* Step 3: Shipped */}
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold ${
                          currentLevel >= 3
                            ? "bg-[#E3F0FF] text-[#3B82F6]"
                            : "bg-gray-100 text-gray-400"
                        }`}
                      >
                        {currentLevel >= 3 ? "✓" : "3"}
                      </div>
                      <div>
                        <p className={`font-bold ${currentLevel >= 3 ? "text-[#171136]" : "text-gray-400"}`}>
                          Order Shipped
                        </p>
                        <p className="text-[11px] text-[#736E9B] mt-0.5 font-mono">
                          {trackingNum}
                        </p>
                      </div>
                    </div>

                    {/* Step 4: Delivered */}
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold ${
                          currentLevel >= 4
                            ? "bg-[#E7F8F0] text-[#2ECC8F]"
                            : "bg-gray-100 text-gray-400"
                        }`}
                      >
                        {currentLevel >= 4 ? "✓" : "4"}
                      </div>
                      <div>
                        <p className={`font-bold ${currentLevel >= 4 ? "text-[#171136]" : "text-gray-400"}`}>
                          Delivered
                        </p>
                        <p className="text-[11px] text-[#736E9B] mt-0.5">
                          Delivered to shipping address.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sticky Action Footer when editing order */}
                {isEditingOrder && (
                  <div className="sticky bottom-4 z-20 flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white/95 backdrop-blur-md rounded-2xl border border-[#7B5CFF]/30 shadow-[0_12px_32px_rgba(123,92,255,0.18)] animate-in slide-in-from-bottom-3 duration-200">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF4D6] text-[#B76E00] flex items-center justify-center font-bold shrink-0">
                        <IconEdit className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#171136]">Editing Order #{currentOrder.order_number}</p>
                        <p className="text-[11px] text-[#736E9B]">Make sure to save your changes to customer, address, status, items and amounts.</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={() => setIsEditingOrder(false)}
                        className="px-4 py-2 bg-white hover:bg-[#F6F1FF] text-[#736E9B] hover:text-[#171136] font-bold text-xs rounded-xl border border-[#EAE3F7] transition-all cursor-pointer shadow-2xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveOrderChanges(currentOrder)}
                        disabled={savingOrder}
                        className="px-5 py-2 bg-[#2ECC8F] hover:bg-[#28B880] text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-75"
                      >
                        {savingOrder ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Saving Changes...</span>
                          </>
                        ) : (
                          <>
                            <IconCheck className="w-3.5 h-3.5" />
                            <span>Save Order Changes</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ========================================================= */}
          {/* 4.6) VIEW: ORDERS -> CUSTOM / MANUAL ORDER FULL PAGE */}
          {/* ========================================================= */}
          {activeNav === "orders-custom" && (
            <CustomOrderPage
              products={products}
              onCancel={() => navigateTo("orders-all", "/admin/orders")}
              onOrderCreated={(newOrder) => {
                setOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);
                setSelectedOrder(newOrder);
                showToast(`✓ Order #${newOrder.order_number || "Custom"} created successfully!`);
                
                // Immediately update local product stock
                if (newOrder.items && Array.isArray(newOrder.items)) {
                  setProducts((prevProds) => {
                    return prevProds.map((p) => {
                      const matchingItem = newOrder.items.find(
                        (it: any) =>
                          String(it.productId || it.product_id || it.product || it.id) === String(p.id) ||
                          (it.name && it.name.trim().toLowerCase() === p.name.trim().toLowerCase())
                      );
                      if (matchingItem && typeof p.stock === "number") {
                        return {
                          ...p,
                          stock: Math.max(0, p.stock - (matchingItem.quantity || 1)),
                        };
                      }
                      return p;
                    });
                  });
                }

                // Sync products in background
                getAllProducts({ all: true }).then((prods) => {
                  if (prods && Array.isArray(prods)) setProducts(prods);
                }).catch(() => {});

                navigateTo("orders-single", `/admin/orders/${newOrder.id || newOrder.order_number}`);
              }}
            />
          )}

          {/* ========================================================= */}
          {/* 5) VIEW: USERS -> ALL USERS */}
          {/* ========================================================= */}
          {activeNav === "users-all" && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
                    All Users
                  </h1>
                  <p className="text-xs sm:text-sm text-[#736E9B]">
                    Manage store customer accounts, administrators, and role permissions
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      getCustomRoles().then(setCustomRolesList);
                      setIsAddUserOpen(true);
                    }}
                    className="bg-[#FF4D6D] hover:bg-[#ff3358] text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <IconPlus className="w-4 h-4" />
                    <span>+ Add New User</span>
                  </button>
                </div>
              </div>

              {/* Role Filter Tabs */}
              <div className="flex border-b border-[#EAE3F7] gap-2">
                <button
                  onClick={() => setUserRoleFilter("all")}
                  className={`pb-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer ${
                    userRoleFilter === "all"
                      ? "border-[#FF4D6D] text-[#FF4D6D]"
                      : "border-transparent text-[#736E9B] hover:text-[#171136]"
                  }`}
                >
                  All Users ({usersList.length})
                </button>
                <button
                  onClick={() => setUserRoleFilter("customer")}
                  className={`pb-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer ${
                    userRoleFilter === "customer"
                      ? "border-[#FF4D6D] text-[#FF4D6D]"
                      : "border-transparent text-[#736E9B] hover:text-[#171136]"
                  }`}
                >
                  Customers ({usersList.filter((u) => u.role === "customer").length})
                </button>
                <button
                  onClick={() => setUserRoleFilter("admin")}
                  className={`pb-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer ${
                    userRoleFilter === "admin"
                      ? "border-[#FF4D6D] text-[#FF4D6D]"
                      : "border-transparent text-[#736E9B] hover:text-[#171136]"
                  }`}
                >
                  Admins ({usersList.filter((u) => u.role === "admin").length})
                </button>
                <button
                  onClick={() => setUserRoleFilter("staff")}
                  className={`pb-3 px-4 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer ${
                    userRoleFilter === "staff"
                      ? "border-[#FF4D6D] text-[#FF4D6D]"
                      : "border-transparent text-[#736E9B] hover:text-[#171136]"
                  }`}
                >
                  Custom Roles ({usersList.filter((u) => u.role === "staff").length})
                </button>
              </div>

              {/* Users Data Table */}
              <div className="bg-white rounded-3xl border border-[#EAE3F7] p-6 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EAE3F7] text-[#8A84A6]">
                        <th className="pb-3 font-semibold">User</th>
                        <th className="pb-3 font-semibold">Email</th>
                        <th className="pb-3 font-semibold">Phone</th>
                        <th className="pb-3 font-semibold">Role</th>
                        <th className="pb-3 font-semibold text-right">Joined Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EBF8]">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-[#F8F6FD] transition-colors">
                          <td className="py-3.5 flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-full bg-[#171136] text-white flex items-center justify-center font-bold text-xs shrink-0">
                              {(u.first_name ? u.first_name[0] : (u.email ? u.email[0] : "U")).toUpperCase()}
                            </span>
                            <span className="font-bold text-[#171136]">
                              {[u.first_name, u.last_name].filter(Boolean).join(" ") || u.email.split("@")[0] || "User"}
                            </span>
                          </td>
                          <td className="py-3.5 text-[#736E9B] font-medium">{u.email}</td>
                          <td className="py-3.5 text-[#736E9B]">{u.phone || "—"}</td>
                          <td className="py-3.5">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                                u.role === "admin"
                                  ? "bg-[#EFE9FF] text-[#7B5CFF] border border-[#7B5CFF]/30"
                                  : u.role === "staff"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-[#FFF1F4] text-[#FF4D6D] border border-[#FF4D6D]/30"
                              }`}
                            >
                              {u.role === "staff" ? (u.custom_role_name || "Custom Role") : u.role}
                            </span>
                          </td>
                          <td className="py-3.5 text-[11px] text-[#736E9B] text-right">
                            {new Date(u.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeNav === "roles-manage" && (
            hasPerm(user, "roles.view") ? (
              <RoleManager currentUser={user} />
            ) : (
              <div className="bg-white rounded-3xl border border-[#EAE3F7] p-10 text-center text-sm font-bold text-[#736E9B]">
                You do not have permission to manage roles.
              </div>
            )
          )}

          {/* ============================================================= */}
          {/* VIEW: PARTNER STORES LIST */}
          {/* ============================================================= */}
          {activeNav === "stores-all" && (
            <PartnerStoresList
              stores={stores}
              loading={loadingStores}
              onRefresh={fetchStoresData}
              onOpenStore={(id) => {
                setCurrentStoreId(String(id));
                navigateTo("stores-single", `/admin/stores/${id}`);
              }}
              onCreateStore={() => navigateTo("stores-form")}
            />
          )}

          {/* ============================================================= */}
          {/* VIEW: PARTNER STORE DETAIL */}
          {/* ============================================================= */}
          {activeNav === "stores-single" && currentStoreId && (
            <PartnerStoreDetail
              storeId={currentStoreId}
              onBack={() => {
                fetchStoresData();
                navigateTo("stores-all");
              }}
              showToast={showToast}
            />
          )}

          {/* ============================================================= */}
          {/* VIEW: PARTNER STORE FORM */}
          {/* ============================================================= */}
          {activeNav === "stores-form" && (
            <PartnerStoreForm
              onSaved={(newStore) => {
                fetchStoresData();
                if (newStore?.id) {
                  setCurrentStoreId(String(newStore.id));
                  navigateTo("stores-single", `/admin/stores/${newStore.id}`);
                } else {
                  navigateTo("stores-all");
                }
              }}
              onCancel={() => navigateTo("stores-all")}
              showToast={showToast}
            />
          )}

          {/* ============================================================= */}
          {/* VIEW: SYSTEM & REQUEST LOGS */}
          {/* ============================================================= */}
          {activeNav === "logs" && (
            <AdminLogsView onBackToDashboard={() => navigateTo("dashboard")} />
          )}

          {/* ============================================================= */}
          {/* VIEW: SETTINGS -> CHANGE PASSWORD */}
          {/* ============================================================= */}
          {activeNav === "settings-password" && (
            <div className="space-y-6 max-w-5xl">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#736E9B] mb-1">
                    <span>Settings</span>
                    <span>/</span>
                    <span className="text-[#FF4D6D]">Change Password</span>
                  </div>
                  <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl sm:text-3xl text-[#171136] tracking-tight">
                    Change Password
                  </h1>
                  <p className="text-xs sm:text-sm text-[#736E9B] mt-0.5">
                    Update your administrator password to maintain account security
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E9FBF3] text-[#0FA968] text-xs font-bold border border-[#0FA968]/20">
                    <span className="w-2 h-2 rounded-full bg-[#0FA968] animate-pulse" />
                    Security Status: Protected
                  </span>
                </div>
              </div>

              {/* Grid: Form (Left) & Security Tips (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Password Form Card */}
                <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3F7] shadow-xs space-y-6">
                  {/* Account Identity Header */}
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F8F6FD] border border-[#EAE3F7]">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF4D6D] to-[#7B5CFF] text-white flex items-center justify-center font-extrabold text-base shadow-sm shrink-0">
                      {avatarInitial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-sm text-[#171136] truncate">
                          {userFullName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#7B5CFF]/15 text-[#7B5CFF] text-[10px] font-extrabold uppercase tracking-wide">
                          {user?.role || "ADMIN"}
                        </span>
                      </div>
                      <p className="text-xs text-[#736E9B] truncate font-mono mt-0.5">
                        {user?.email || "admin@example.com"}
                      </p>
                    </div>
                  </div>

                  {/* Feedback Notification */}
                  {passwordFeedback && (
                    <div
                      className={`p-4 rounded-2xl text-xs font-bold flex items-start gap-3 animate-in fade-in slide-in-from-top-2 ${
                        passwordFeedback.type === "success"
                          ? "bg-[#E9FBF3] text-[#0FA968] border border-[#0FA968]/30"
                          : "bg-[#FFF0F4] text-[#FF4D6D] border border-[#FF4D6D]/30"
                      }`}
                    >
                      <span className="text-base leading-none shrink-0 mt-0.5">
                        {passwordFeedback.type === "success" ? "✓" : "⚠"}
                      </span>
                      <p className="flex-1 leading-relaxed">{passwordFeedback.message}</p>
                    </div>
                  )}

                  <form onSubmit={handleChangePassword} className="space-y-5">
                    {/* 1. Current Password */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          Current Password <span className="text-[#FF4D6D]">*</span>
                        </label>
                      </div>
                      <div className="relative">
                        <input
                          type={showCurrentPassword ? "text" : "password"}
                          value={pwdCurrent}
                          onChange={(e) => setPwdCurrent(e.target.value)}
                          required
                          placeholder="Enter your current password"
                          className="w-full px-4 py-3 pr-11 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-xs font-semibold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#736E9B] hover:text-[#171136] transition-colors p-1 cursor-pointer"
                          title={showCurrentPassword ? "Hide password" : "Show password"}
                        >
                          {showCurrentPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* 2. New Password */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          New Password <span className="text-[#FF4D6D]">*</span>
                        </label>
                        {pwdNew && (
                          <span
                            className={`text-[11px] font-extrabold ${
                              pwdNew.length >= 8 ? "text-[#0FA968]" : pwdNew.length >= 6 ? "text-amber-600" : "text-[#FF4D6D]"
                            }`}
                          >
                            {pwdNew.length >= 8 ? "Strong" : pwdNew.length >= 6 ? "Moderate" : "Too short (min 6 chars)"}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={showNewPassword ? "text" : "password"}
                          value={pwdNew}
                          onChange={(e) => setPwdNew(e.target.value)}
                          required
                          placeholder="Enter a strong new password (min. 6 characters)"
                          className="w-full px-4 py-3 pr-11 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-xs font-semibold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#736E9B] hover:text-[#171136] transition-colors p-1 cursor-pointer"
                          title={showNewPassword ? "Hide password" : "Show password"}
                        >
                          {showNewPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                        </button>
                      </div>

                      {/* Password Strength Progress Bar */}
                      {pwdNew && (
                        <div className="w-full bg-[#EAE3F7] h-1.5 rounded-full overflow-hidden mt-2">
                          <div
                            className={`h-full transition-all duration-300 rounded-full ${
                              pwdNew.length >= 8 ? "w-full bg-[#0FA968]" : pwdNew.length >= 6 ? "w-2/3 bg-amber-500" : "w-1/3 bg-[#FF4D6D]"
                            }`}
                          />
                        </div>
                      )}
                    </div>

                    {/* 3. Confirm New Password */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="font-bold text-xs text-[#171136]">
                          Confirm New Password <span className="text-[#FF4D6D]">*</span>
                        </label>
                        {pwdConfirm && (
                          <span
                            className={`text-[11px] font-extrabold ${
                              pwdNew === pwdConfirm ? "text-[#0FA968]" : "text-[#FF4D6D]"
                            }`}
                          >
                            {pwdNew === pwdConfirm ? "✓ Passwords match" : "✗ Passwords do not match"}
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={pwdConfirm}
                          onChange={(e) => setPwdConfirm(e.target.value)}
                          required
                          placeholder="Re-type your new password"
                          className="w-full px-4 py-3 pr-11 rounded-2xl border border-[#EAE3F7] bg-[#FAF8FD] focus:bg-white text-xs font-semibold text-[#171136] focus:outline-none focus:border-[#FF4D6D] transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#736E9B] hover:text-[#171136] transition-colors p-1 cursor-pointer"
                          title={showConfirmPassword ? "Hide password" : "Show password"}
                        >
                          {showConfirmPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-4 border-t border-[#F0EBF8] flex items-center justify-between gap-3 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setPwdCurrent("");
                          setPwdNew("");
                          setPwdConfirm("");
                          setPasswordFeedback(null);
                        }}
                        className="px-4 py-2.5 rounded-xl border border-[#EAE3F7] text-xs font-bold text-[#736E9B] hover:bg-[#F8F6FD] hover:text-[#171136] transition-all cursor-pointer"
                      >
                        Reset
                      </button>

                      <button
                        type="submit"
                        disabled={submittingPassword}
                        className="px-6 py-2.5 rounded-xl bg-[#FF4D6D] hover:bg-[#ff3358] text-white text-xs font-bold transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
                      >
                        {submittingPassword ? (
                          <>
                            <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            <span>Saving Changes...</span>
                          </>
                        ) : (
                          <>
                            <IconLock className="w-3.5 h-3.5" />
                            <span>Save New Password</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Right Side Security Advisory Card */}
                <div className="space-y-4">
                  <div className="bg-white rounded-3xl p-6 border border-[#EAE3F7] shadow-xs space-y-4">
                    <div className="flex items-center gap-2.5 pb-3 border-b border-[#F0EBF8]">
                      <div className="w-8 h-8 rounded-xl bg-[#FFF0F4] text-[#FF4D6D] flex items-center justify-center">
                        <IconShield className="w-4 h-4" />
                      </div>
                      <h3 className="font-extrabold text-sm text-[#171136]">Security Guidelines</h3>
                    </div>

                    <ul className="space-y-3 text-xs text-[#5C5478]">
                      <li className="flex items-start gap-2">
                        <span className="text-[#0FA968] font-extrabold mt-0.5">✓</span>
                        <span>Use at least 8 characters with a combination of uppercase letters, numbers, and symbols.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#0FA968] font-extrabold mt-0.5">✓</span>
                        <span>Avoid using personal names, birthdays, or easily guessable dictionary words.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-[#0FA968] font-extrabold mt-0.5">✓</span>
                        <span>Never share your administrator login. Create dedicated team member accounts from the <strong>Users</strong> menu.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="bg-gradient-to-br from-[#1C1440] to-[#2A2159] text-white rounded-3xl p-6 shadow-md space-y-3">
                    <div className="flex items-center gap-2">
                      <IconKey className="w-4 h-4 text-[#FF4D6D]" />
                      <h4 className="font-bold text-xs text-white uppercase tracking-wider">Account Protection</h4>
                    </div>
                    <p className="text-xs text-[#C7C0E8] leading-relaxed">
                      Changing your password will immediately secure your account across all active sessions.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* VIEW: MARKETING -> COUPONS & DISCOUNTS */}
          {/* ============================================================= */}
          {activeNav === "marketing-coupons" && <CouponsManager />}

          {/* ============================================================= */}
          {/* VIEW: EXPENSES & OPERATING COSTS */}
          {/* ============================================================= */}
          {activeNav.startsWith("expenses") && <ExpensesManager />}
          {activeNav === "events" && (eventDetailId
            ? <EventDetail
                key={`${eventDetailId}-${eventOrdersRoute ? "orders" : "details"}`}
                eventId={eventDetailId}
                initialEvent={String(selectedEvent?.id) === eventDetailId ? selectedEvent : null}
                initialTab={eventOrdersRoute ? "orders" : "overview"}
                onBack={() => navigateTo("events")}
              />
            : <EventsManager onManage={(event) => {
                setSelectedEvent(event);
                navigateTo("events", `/admin/events/${event.id}`);
              }} />)}
        </main>
      </div>




      {/* ============================================================= */}
      {/* MODAL: DELETE PRODUCT CONFIRMATION */}
      {/* ============================================================= */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 bg-[#171136]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-3">
              <IconTrash className="w-6 h-6" />
            </div>
            <h3 className="font-[family-name:var(--font-display)] font-extrabold text-lg text-[#171136] mb-1">
              Delete Product?
            </h3>
            <p className="text-xs text-[#736E9B] mb-5">
              Are you sure you want to remove <strong>{deletingProduct.name}</strong> from the catalog?
            </p>
            <div className="flex justify-center gap-2 text-xs font-bold">
              <button
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteProduct}
                className="px-4 py-2 rounded-xl bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: BULK DELETE PRODUCTS CONFIRMATION */}
      {/* ============================================================= */}
      {showBulkDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-[#171136]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center animate-in zoom-in-95">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center mx-auto mb-4">
              <IconTrash className="w-7 h-7" />
            </div>
            <h3 className="font-[family-name:var(--font-display)] font-extrabold text-xl text-[#171136] mb-2">
              Bulk Delete {selectedProductIds.length} Products?
            </h3>
            <p className="text-xs sm:text-sm text-[#736E9B] mb-6 leading-relaxed">
              Are you sure you want to permanently delete these <strong>{selectedProductIds.length}</strong> selected products? This action cannot be undone and will remove them from your catalog and store channels.
            </p>
            <div className="flex items-center justify-center gap-3 text-xs font-bold">
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() => setShowBulkDeleteConfirm(false)}
                className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={handleExecuteBulkDelete}
                className="px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-2"
              >
                {isBulkDeleting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <IconTrash className="w-4 h-4" />
                    <span>Yes, Delete All {selectedProductIds.length}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: ADD USER */}
      {/* ============================================================= */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 bg-[#171136]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-[family-name:var(--font-display)] font-extrabold text-xl text-[#171136]">
                Add New User
              </h3>
              <button
                onClick={() => setIsAddUserOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F6F1FF] flex items-center justify-center text-[#171136] cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#171136] block mb-1">First Name *</label>
                  <input
                    name="first_name"
                    required
                    placeholder="Alex"
                    className="w-full p-2.5 rounded-xl border border-[#EAE3F7] focus:outline-none focus:border-[#FF4D6D]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#171136] block mb-1">Last Name *</label>
                  <input
                    name="last_name"
                    required
                    placeholder="Morgan"
                    className="w-full p-2.5 rounded-xl border border-[#EAE3F7] focus:outline-none focus:border-[#FF4D6D]"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#171136] block mb-1">Email Address</label>
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="user@kawaiisubete.com"
                  className="w-full p-2.5 rounded-xl border border-[#EAE3F7] focus:outline-none focus:border-[#FF4D6D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#171136] block mb-1">Temporary Password</label>
                  <input
                    type="password"
                    name="password"
                    defaultValue="User1234!"
                    required
                    className="w-full p-2.5 rounded-xl border border-[#EAE3F7] focus:outline-none focus:border-[#FF4D6D]"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#171136] block mb-1">Role</label>
                  <select
                    name="role"
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as "customer" | "staff" | "admin")}
                    className="w-full p-2.5 rounded-xl border border-[#EAE3F7] bg-white focus:outline-none focus:border-[#FF4D6D]"
                  >
                    <option value="customer">Customer</option>
                    <option value="staff">Custom Role (Staff)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              {newUserRole === "staff" && (
                <div>
                  <label className="font-bold text-[#171136] block mb-1">Select Custom Role *</label>
                  <select
                    required
                    value={newUserCustomRoleId}
                    onChange={(e) => setNewUserCustomRoleId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-[#EAE3F7] bg-white focus:outline-none focus:border-[#FF4D6D]"
                  >
                    <option value="">-- Choose a Custom Role --</option>
                    {customRolesList.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.permissions?.length || 0} permissions)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="font-bold text-[#171136] block mb-1">Phone Number (Optional)</label>
                <input
                  name="phone"
                  placeholder="+880 1700-000000"
                  className="w-full p-2.5 rounded-xl border border-[#EAE3F7] focus:outline-none focus:border-[#FF4D6D]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddUserOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#FF4D6D] text-white font-bold hover:bg-[#ff3358] shadow-md cursor-pointer"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {lotModalProduct && (
        <ProductLotModal
          product={lotModalProduct}
          onClose={() => setLotModalProduct(null)}
          onProductUpdated={(updated) => {
            setProducts((prev) =>
              prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
            );
            if (editingProduct && editingProduct.id === updated.id) {
              setEditingProduct((prev: any) => ({ ...prev, ...updated }));
              setFormStock(updated.stock ?? 0);
              if (updated.tradePrice) setFormTradePrice(updated.tradePrice.replace("৳", ""));
              if (updated.regularPrice) setFormRegularPrice(updated.regularPrice.replace("৳", ""));
              if (updated.discountedPrice) setFormDiscountedPrice(updated.discountedPrice.replace("৳", ""));
            }
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
}

// ....