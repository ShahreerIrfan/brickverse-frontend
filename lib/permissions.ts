import type { User } from "@/components/productData";

export type PermissionAction = {
  code: string;
  label: string;
};

export type PermissionItem = {
  key: string;
  label: string;
  actions: PermissionAction[];
};

export type PermissionGroup = {
  group: string;
  key: string;
  items: PermissionItem[];
};

export type CustomRole = {
  id: number;
  name: string;
  slug: string;
  description?: string;
  permissions: string[];
  is_active: boolean;
  users_count: number;
  created_at?: string;
  updated_at?: string;
};

export type RoleInvite = {
  id: number;
  email: string;
  token: string;
  custom_role?: number | null;
  custom_role_name?: string | null;
  permissions: string[];
  invited_by_email?: string | null;
  is_used: boolean;
  is_expired: boolean;
  accepted_at?: string | null;
  expires_at: string;
  created_at: string;
};

export function isFullAdmin(user?: User | null): boolean {
  return Boolean(user && user.role === "admin");
}

export function hasPerm(user: User | null | undefined, code: string): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role !== "staff") return false;
  return Array.isArray(user.permissions) && user.permissions.includes(code);
}

export function hasAnyPerm(user: User | null | undefined, codes: string[]): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return codes.some((c) => hasPerm(user, c));
}

export function canAccessAdminPanel(user?: User | null): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return user.role === "staff" && Array.isArray(user.permissions) && user.permissions.length > 0;
}

export function getFirstPermittedAdminUrl(user?: User | null): string {
  if (!user || user.role === "admin" || hasPerm(user, "dashboard.view")) return "/admin";
  const routes: Array<[string[], string]> = [
    [["products.view"], "/admin/products"],
    [["categories.view"], "/admin/products/taxonomy"],
    [["orders.view"], "/admin/orders"],
    [["orders.create_custom"], "/admin/custom-order"],
    [["appearance.mega_menu.view"], "/admin/appearance/mega-menu"],
    [["appearance.hero_slides.view"], "/admin/appearance/hero-slides"],
    [["appearance.sections.view"], "/admin/appearance/homepage-sections"],
    [["appearance.promo_banners.view"], "/admin/appearance/promo-banners"],
    [["blog.view"], "/admin/blog"],
    [["coupons.view"], "/admin/marketing/coupons"],
    [["users.view"], "/admin/users"],
    [["roles.view"], "/admin/roles"],
    [["stores.view"], "/admin/stores"],
    [["expenses.view"], "/admin/expenses"],
    [["events.view"], "/admin/events"],
    [["logs.view"], "/admin/logs"],
  ];
  for (const [codes, path] of routes) {
    if (hasAnyPerm(user, codes)) return path;
  }
  return "/admin/settings/password";
}
