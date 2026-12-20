export type GroupItem = {
  childId: string;
  name: string;
  slug?: string;
  image: string;
  quantity: number;
  price: string;
  priceValue: number;
  stock?: number;
  preOrderEnabled?: boolean;
};

export type ProductType = "simple" | "grouped";

export type Product = {
  id: string;
  slug?: string;
  sku?: string;
  category: string;
  categoryColor?: string;
  subcategory?: any;
  subcategoryId?: string;
  name: string;
  subtitle?: string;
  series?: string;
  categoryPath?: { id: string; label: string; slug: string }[];
  image: string;
  image_file?: string | null;
  gallery_images?: {
    id: number;
    image_file?: string | null;
    image_url?: string;
    imageUrl?: string;
    order?: number;
  }[];
  cardBg?: string;
  badge?: string;
  badgeColor?: string;
  rating?: number;
  reviews?: number;
  price: string;
  originalPrice?: string;
  regularPrice?: string;
  discountedPrice?: string;
  tradePrice?: string;
  discountPercent?: number;
  accent?: string;
  description?: string;
  stock?: number;
  preOrderEnabled?: boolean;
  productType?: ProductType;
  groupItems?: GroupItem[];
  bundleTotal?: number | null;
  thumbnails?: string[];
  reviews_list?: {
    id: number;
    author: string;
    rating: number;
    comment: string;
    date: string;
  }[];
  is_active?: boolean;

  hasLots?: boolean;
  activeLot?: {
    id: number;
    lotNumber: string;
    tradePrice: string;
    mrp: string;
    discountedPrice?: string;
    remainingQuantity: number;
    initialQuantity: number;
  } | null;
  activeLots?: Array<{
    id: number;
    lotNumber: string;
    remainingQuantity: number;
    mrp: string;
    discountedPrice?: string;
    tradePrice?: string;
    sellingPrice: number;
  }>;
  lotsCount?: number;
};

export type ProductLot = {
  id: number;
  productId: string;
  lotNumber: string;
  tradePrice: string;
  mrp: string;
  discountedPrice?: string;
  initialQuantity: number;
  remainingQuantity: number;
  isActive: boolean;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
};



// A category tree node. Categories are self-referential now (parent can be
// any other category, to any depth) rather than a fixed Category/SubCategory
// split, so this one type covers both a top-level category and any of its
// nested children.
export type Category = {
  id: string;
  label: string;
  slug?: string;
  parent?: string | null;
  parentLabel?: string | null;
  color: string;
  icon_type?: string;
  category_icon?: string;
  categoryIcon?: string;
  category_icon_file?: string | null;
  featured?: boolean;
  order?: number;
  is_active?: boolean;
  show_in_mega_menu?: boolean;
  mega_menu_order?: number;
  show_on_homepage?: boolean;
  homepage_order?: number;
  subtreeProductCount?: number;
  subcategories?: Category[];
  childrenCount?: number;
  productCount?: number;
};

// Kept as an alias: a product's `subcategory` and a category's immediate
// `subcategories` are just Category rows one level down.
export type SubCategory = Category;

export type UserRole = "admin" | "staff" | "customer";

export type User = {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  avatar?: string;
  role: UserRole;
  custom_role?: number | null;
  custom_role_name?: string | null;
  extra_permissions?: string[];
  permissions?: string[];
  is_verified?: boolean;
  created_at?: string;
};

export type ProductSection = {
  id: string;
  eyebrow: string;
  eyebrowColor: string;
  title: string;
  itemCount: string;
  accent: string;
  products: Product[];
  href?: string;
};

export const productSections: ProductSection[] = [];

export type HeroSlide = {
  id: number;
  title: string;
  subtitle?: string;
  button_text?: string;
  buttonText?: string;
  button_link?: string;
  buttonLink?: string;
  image?: string | null;
  order?: number;
  is_active?: boolean;
};

export type PromoBannerType = "category" | "offer";
export type PromoBannerGradient = "purple" | "yellow" | "pink" | "blue" | "dark";

export type PromoBanner = {
  id: number;
  banner_type: PromoBannerType;
  bannerType?: PromoBannerType;
  badge_text: string;
  badgeText?: string;
  title: string;
  highlight_word?: string;
  highlightWord?: string;
  subtitle?: string;
  button_text?: string;
  buttonText?: string;
  button_url?: string;
  buttonUrl?: string;
  image?: string | null;
  gradient_type?: PromoBannerGradient;
  gradientType?: PromoBannerGradient;
  countdown_end?: string | null;
  countdownEnd?: string | null;
  order?: number;
  is_active?: boolean;
  isActive?: boolean;
  created_at?: string;
  updated_at?: string;
};

export const categories: Category[] = [];
