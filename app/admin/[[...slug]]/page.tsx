"use client";

import React, { useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { canAccessAdminPanel, getFirstPermittedAdminUrl } from "@/lib/permissions";
import AdminDashboard from "@/components/AdminDashboard";

interface PageProps {
  params: Promise<{ slug?: string[] }>;
}

export default function AdminRoutePage({ params }: PageProps) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const resolvedParams = use(params);
  const slug = resolvedParams.slug || [];

  // Map slug array to AdminDashboard tab
  // /admin                       -> dashboard
  // /admin/products              -> products-all
  // /admin/products/new          -> products-form
  // /admin/products/taxonomy     -> products-taxonomy
  // /admin/appearance/mega-menu  -> appearance-mega-menu
  // /admin/appearance/hero-slides -> appearance-hero-slides
  // /admin/appearance/homepage-sections -> appearance-homepage-sections
  // /admin/appearance/promo-banners     -> appearance-promo-banners
  // /admin/orders                -> orders-all
  // /admin/users                 -> users-all
  let initialNav:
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
    | "logs" = "dashboard";
  let initialOrderId: string | undefined = undefined;
  let initialStoreId: string | undefined = undefined;
  let initialBlogPostId: string | undefined = undefined;

  if (slug.length >= 2 && slug[0] === "products") {
    if (slug[1] === "new" || slug[1] === "edit" || slug[1] === "add") {
      initialNav = "products-form";
    } else if (slug[1] === "taxonomy" || slug[1] === "categories") {
      initialNav = "products-taxonomy";
    } else {
      initialNav = "products-all";
    }
  } else if (slug.length === 1 && slug[0] === "products") {
    initialNav = "products-all";
  } else if (slug[0] === "appearance" && slug[1] === "mega-menu") {
    initialNav = "appearance-mega-menu";
  } else if (slug[0] === "appearance" && slug[1] === "hero-slides") {
    initialNav = "appearance-hero-slides";
  } else if (slug[0] === "appearance" && slug[1] === "homepage-sections") {
    initialNav = "appearance-homepage-sections";
  } else if (slug[0] === "appearance" && (slug[1] === "promo-banners" || slug[1] === "promo-banner")) {
    initialNav = "appearance-promo-banners";
  } else if (slug[0] === "marketing" || slug[0] === "coupons") {
    initialNav = "marketing-coupons";
  } else if (slug[0] === "expenses" || slug[0] === "expense") {
    initialNav = "expenses-all";
  } else if (slug[0] === "events") {
    initialNav = "events";
  } else if (slug[0] === "custom-order" || (slug[0] === "orders" && (slug[1] === "custom" || slug[1] === "new"))) {
    initialNav = "orders-custom";
  } else if (slug[0] === "orders") {
    if (slug.length >= 2) {
      initialNav = "orders-single";
      initialOrderId = slug[1];
    } else {
      initialNav = "orders-all";
    }
  } else if (slug[0] === "users") {
    initialNav = "users-all";
  } else if (slug[0] === "roles") {
    initialNav = "roles-manage";
  } else if (slug[0] === "settings") {
    initialNav = "settings-password";
  } else if (slug[0] === "stores") {
    if (slug.length >= 2 && slug[1] === "new") {
      initialNav = "stores-form";
    } else if (slug.length >= 2) {
      initialNav = "stores-single";
      initialStoreId = slug[1];
    } else {
      initialNav = "stores-all";
    }
  } else if (slug[0] === "logs") {
    initialNav = "logs";
  } else if (slug[0] === "blog") {
    if (slug.length >= 2 && (slug[1] === "new" || slug[1] === "add")) {
      initialNav = "blog-form";
    } else if (slug.length >= 3 && slug[1] === "edit") {
      initialNav = "blog-form";
      initialBlogPostId = slug[2];
    } else if (slug.length >= 2 && slug[1] === "taxonomy") {
      initialNav = "blog-taxonomy";
    } else {
      initialNav = "blog-all";
    }
  }

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    } else if (!isLoading && isAuthenticated && !canAccessAdminPanel(user)) {
      router.replace("/dashboard");
    } else if (!isLoading && isAuthenticated && user?.role === "staff" && slug.length === 0) {
      const firstUrl = getFirstPermittedAdminUrl(user);
      if (firstUrl !== "/admin") {
        router.replace(firstUrl);
      }
    }
  }, [isLoading, isAuthenticated, user, router, slug.length]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FFF6EE] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#FF4D6D] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-[#736E9B]">Loading Kawaii Subete Admin Workspace...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user || !canAccessAdminPanel(user)) {
    return null;
  }

  return (
    <AdminDashboard
      user={user}
      initialNav={initialNav}
      initialOrderId={initialOrderId}
      initialStoreId={initialStoreId}
      initialBlogPostId={initialBlogPostId}
    />
  );
}
