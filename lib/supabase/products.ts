import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchChosenIds, fetchSuggestionRules, inChosenOrder, mixSuggestions } from "@/lib/suggestions";
import { withPreOrderStock } from "@/lib/pre-orders";
import { createPublicClient } from "@/lib/supabase/public";

export type ProductVariation = {
  id: string;
  size: string | null;
  color: string | null;
  color_hex: string | null;
  image_url: string | null;
  image_urls?: string[];
  stock_quantity: number;
  price: number;
  compare_at_price: number | null;
  is_visible: boolean;
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  category_id: string;
  sub_category_id: string | null;
  sub_sub_category_id: string | null;
  description: string | null;
  image_url: string | null;
  is_visible: boolean;
  is_pre_order?: boolean | null;
  product_variations: ProductVariation[];
};

export type ProductWithPrice = Product & {
  minPrice: number | null;
  maxPrice: number | null;
  inStock: boolean;
};

// Only what ProductCard and the filters read, since all of it is sent to the browser.
const CARD_FIELDS = `
  id, sku, name, category_id, sub_category_id, sub_sub_category_id, image_url, is_visible, is_pre_order,
  product_variations(id, size, color, color_hex, image_url, image_urls, stock_quantity, price, compare_at_price, is_visible),
  category:categories(is_visible),
  sub_category:sub_categories(is_visible),
  sub_sub_category:sub_sub_categories(is_visible)
`;

// ProductCard only shows the first photo of each variation.
const toCardVariation = (v: any) => ({ ...v, image_urls: v.image_urls?.slice(0, 1) });

/** Drops products in hidden categories, and adds the price range and stock that the cards show. */
function toCards(rows: any[]): ProductWithPrice[] {
  const isVis = (cat: any, id: string | null) => {
    if (id && !cat) return false; // RLS stripped it, so it's invisible
    if (!cat) return true;
    if (Array.isArray(cat)) return cat.length > 0 ? cat[0].is_visible !== false : true;
    return cat.is_visible !== false;
  };

  // Filter out products whose parent categories are invisible
  const validData = rows.filter((p) => {
    if (!isVis(p.category || p.categories, p.category_id)) return false;
    if (!isVis(p.sub_category || p.sub_categories, p.sub_category_id)) return false;
    if (!isVis(p.sub_sub_category || p.sub_sub_categories, p.sub_sub_category_id)) return false;
    return true;
  });

  return validData.map((p) => {
    const visibleVariations = withPreOrderStock<any>((p.product_variations || []).filter((v: any) => v.is_visible), p.is_pre_order);
    const prices = visibleVariations.map((v: any) => Number(v.price));
    const minPrice = prices.length ? Math.min(...prices) : null;
    const maxPrice = prices.length ? Math.max(...prices) : null;
    const inStock = visibleVariations.some((v: any) => v.stock_quantity > 0);
    return { ...p, product_variations: visibleVariations.map(toCardVariation), minPrice, maxPrice, inStock };
  });
}

export async function getProducts(filters: {
  categoryId?: string;
  subCategoryId?: string;
  subSubCategoryId?: string;
  categoryIds?: string[];
  subCategoryIds?: string[];
  /** Pre-order products only show on /pre-order until they launch, unless an admin chose them. */
  includePreOrder?: boolean;
}): Promise<ProductWithPrice[]> {
  const supabase = createPublicClient();

  let query = supabase
    .from("products")
    .select(CARD_FIELDS)
    .eq("is_visible", true)
    .order("created_at", { ascending: false });

  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.subCategoryId) query = query.eq("sub_category_id", filters.subCategoryId);
  if (filters.subSubCategoryId) query = query.eq("sub_sub_category_id", filters.subSubCategoryId);
  if (filters.categoryIds) query = query.in("category_id", filters.categoryIds);
  if (filters.subCategoryIds) query = query.in("sub_category_id", filters.subCategoryIds);

  const { data, error } = await query;
  if (error) throw error;

  const products = toCards(data as any[]);
  return filters.includePreOrder ? products : products.filter((p) => !p.is_pre_order);
}

export async function getProductById(id: string) {
  const supabase = createPublicClient();

  const { data, error } = await supabase
    .from("products")
    .select(`
      *, 
      product_variations(*),
      category:categories(is_visible),
      sub_category:sub_categories(is_visible),
      sub_sub_category:sub_sub_categories(is_visible)
    `)
    .eq("id", id)
    .eq("is_visible", true)
    .single();

  // No such row, or an id that isn't a UUID, is a real 404. Throw on anything else
  // so a failed fetch keeps the last good cached page instead of caching a 404.
  if (error && error.code !== "PGRST116" && error.code !== "22P02") throw error;
  if (error || !data) return null;

  const isVis = (cat: any, id: string | null) => {
    if (id && !cat) return false; // RLS stripped it
    if (!cat) return true;
    if (Array.isArray(cat)) return cat.length > 0 ? cat[0].is_visible !== false : true;
    return cat.is_visible !== false;
  };

  const raw = data as any;
  if (!isVis(raw.category || raw.categories, raw.category_id)) return null;
  if (!isVis(raw.sub_category || raw.sub_categories, raw.sub_category_id)) return null;
  if (!isVis(raw.sub_sub_category || raw.sub_sub_categories, raw.sub_sub_category_id)) return null;

  const product = raw as Product;
  // Supabase can return null here instead of [] when a product has no
  // matching rows in product_variations — normalize it before use.
  product.product_variations = withPreOrderStock(
    (product.product_variations ?? []).filter((v) => v.is_visible),
    product.is_pre_order
  );

  return product;
}
export async function getRelatedProducts(product: Product, limit = 15) {
  const supabase = createPublicClient();

  const inStockCards = (rows: any[]) => toCards(rows).filter((p) => p.inStock && !p.is_pre_order);

  const selectFields = CARD_FIELDS;

  // ── Step 1: fetch from same subcategory (if product has one) ──
  let primaryResults: ProductWithPrice[] = [];
  if (product.sub_category_id) {
    const { data, error } = await supabase
      .from("products")
      .select(selectFields)
      .eq("is_visible", true)
      .neq("id", product.id)
      .eq("sub_category_id", product.sub_category_id)
      .limit(limit * 3);

    if (error) throw error;
    primaryResults = inStockCards(data ?? []).slice(0, limit);
  }

  // ── Step 2: if still under limit, top up from other subcategories in same category ──
  const needed = limit - primaryResults.length;
  let fallbackResults: ProductWithPrice[] = [];

  if (needed > 0) {
    const excludeIds = [product.id, ...primaryResults.map((p) => p.id)];

    let fallbackQuery = supabase
      .from("products")
      .select(selectFields)
      .eq("is_visible", true)
      .eq("category_id", product.category_id)
      .limit((needed + excludeIds.length) * 3);

    // Exclude already-fetched IDs
    for (const id of excludeIds) {
      fallbackQuery = fallbackQuery.neq("id", id);
    }

    const { data: fallbackData, error } = await fallbackQuery;
    if (error) throw error;
    fallbackResults = inStockCards(fallbackData ?? []).slice(0, needed);
  }

  return [...primaryResults, ...fallbackResults];
}

/** Products customers can pre-order, newest first. */
export async function getPreOrderProducts() {
  const { data, error } = await createPublicClient()
    .from("products")
    .select(CARD_FIELDS)
    .eq("is_visible", true)
    .eq("is_pre_order", true)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return toCards(data as any[]);
}

/** The newest products of one selection. */
async function getSelectedProducts(
  db: SupabaseClient,
  filter: { subCategoryId?: string; productIds?: string[] },
  max = 60
) {
  let query = db.from("products").select(CARD_FIELDS).eq("is_visible", true).order("created_at", { ascending: false }).limit(max);
  if (filter.subCategoryId) query = query.eq("sub_category_id", filter.subCategoryId);
  if (filter.productIds) query = query.in("id", filter.productIds);

  const { data, error } = await query;
  if (error) throw error;
  // Pre-order products only appear when chosen by hand.
  return toCards(data as any[]).filter((p) => filter.productIds || !p.is_pre_order);
}

/** The newest products of one selection that can be bought now. */
export async function getInStockProducts(...args: Parameters<typeof getSelectedProducts>) {
  return (await getSelectedProducts(...args)).filter((p) => p.inStock);
}

/** Products the admin chose by hand to go with these products, sold out ones last. */
export async function getChosenProducts(db: SupabaseClient, productIds: string[]) {
  const ids = await fetchChosenIds(db, productIds);
  return ids.length ? inChosenOrder(await getSelectedProducts(db, { productIds: ids }), ids).sort((a, b) => Number(b.inStock) - Number(a.inStock)) : [];
}

/** "Complete the Look": the products chosen for this one, or else its sub-category's rule. */
export async function getMatchingProducts(product: Product, limit = 8) {
  const db = createPublicClient();
  const chosen = await getChosenProducts(db, [product.id]);
  if (chosen.some((p) => p.inStock)) return chosen;
  if (!product.sub_category_id) return [];

  const targets = (await fetchSuggestionRules(db))[product.sub_category_id] ?? [];
  const groups = await Promise.all(targets.map((subCategoryId) => getInStockProducts(db, { subCategoryId })));
  return mixSuggestions(groups.map((group) => group.filter((p) => p.id !== product.id)), limit, product.id);
}
